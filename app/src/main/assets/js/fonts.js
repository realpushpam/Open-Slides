function fonts(filter = '') {
  const now = $('font').value;
  const list = [...mine, ...G].filter(n => n.toLowerCase().includes(filter.toLowerCase()));
  $('fl').replaceChildren(...list.map(n => {
    const b = document.createElement('button'); b.textContent = n; b.style.fontFamily = family(n);
    if (n === now) b.className = 'on';
    b.onclick = () => { $('fd').close(); $('font').value = n; $('font').onchange(); };
    return b;
  }));
}
$('fq').oninput = () => fonts($('fq').value);
$('fbtn').onclick = () => {
  const d = $('fd'); if (d.open) return d.close();
  $('pop').hidden = true; d.show();
  const r = $('fbtn').getBoundingClientRect();
  d.style.top = (r.bottom + 4) + 'px';
  d.style.left = Math.max(4, Math.min(r.left, innerWidth - d.offsetWidth - 8)) + 'px';
  fonts($('fq').value);
};
$('fx').onclick = () => $('fd').close();
$('fu').onclick = () => $('ff').click();
const fontDb = () => new Promise((ok, no) => { const q = indexedDB.open('openslides-fonts', 1); q.onupgradeneeded = () => q.result.createObjectStore('f'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const FAM = {};
const WNAMES = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' };
function parseFont(file) {
  const stem = file.replace(/\.(ttf|otf|woff2?)$/i, ''), at = stem.indexOf('-');
  const family = at < 0 ? stem : stem.slice(0, at), s = at < 0 ? '' : stem.slice(at).toLowerCase().replace(/[^a-z]/g, '');
  const hit = [['extralight', 200], ['ultralight', 200], ['semibold', 600], ['demibold', 600], ['extrabold', 800], ['ultrabold', 800], ['thin', 100], ['light', 300], ['medium', 500], ['bold', 700], ['heavy', 800], ['black', 900]].find(([k]) => s.includes(k));
  let weight = s.includes('variable') ? '100 900' : String(hit ? hit[1] : 400);
  if (family.toLowerCase() === 'cooperhewitt' && s.includes('heavy')) weight = '900';
  return { family, weight, style: /italic|oblique/.test(s) ? 'italic' : 'normal', stem };
}
function addFace(file, src) {
  const { family: name, weight, style, stem } = parseFont(file);
  document.fonts.add(new FontFace(name, src, { weight, style }));
  if (stem !== name) document.fonts.add(new FontFace(stem, src)); // purane projects ke naam chalte rahein
  (FAM[name] ||= new Set());
  (weight.includes(' ') ? Object.keys(WNAMES) : [weight]).forEach(w => FAM[name].add(w + (style === 'italic' ? 'i' : '')));
  if (!mine.has(name)) { mine.add(name); $('font').add(new Option(name, name)); }
  return name;
}
const variantsOf = name => [...(FAM[name] || ['400', '400i', '700', '700i'])].sort((a, b) => parseInt(a) - parseInt(b) || a.length - b.length)
  .map(v => [v, WNAMES[parseInt(v)] + (v.endsWith('i') ? ' Italic' : '')]);
async function useFont(file, data) {
  await new FontFace('probe', data).load(); // kharab file yahin ruk jayegi
  return addFace(file, data);
}
async function unzipFonts(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf), out = [];
  let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('bad zip');
  let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), off = v.getUint32(p + 42, true);
    const path = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (!/\.(ttf|otf|woff2?)$/i.test(path) || /(^|\/)(__MACOSX\/|\._)/.test(path)) continue;
    try {
      const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true);
      let data = buf.slice(start, start + size);
      if (method === 8) data = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
      else if (method !== 0) continue;
      out.push([path.split('/').pop(), data]);
    } catch (err) {}
  }
  return out;
}
async function uploadFont(input) {
  const files = [...input.files]; input.value = ''; if (!files.length) return null;
  let first = null, ok = 0, bad = 0;
  for (const f of files) {
    let list;
    try { const data = await f.arrayBuffer(); list = /\.zip$/i.test(f.name) ? await unzipFonts(data) : [[f.name, data]]; }
    catch (e) { bad++; continue; }
    for (const [file, data] of list) {
      const name = file.replace(/\.\w+$/, '').replace(/["'\\]/g, '');
      let fam; try { fam = await useFont(name, data); } catch (e) { bad++; continue; }
      first = first || fam; ok++;
      try { (await fontDb()).transaction('f', 'readwrite').objectStore('f').put(data, name); } catch (e) {}
    }
  }
  alert(ok ? `${ok} font add ho gaye` + (bad ? `, ${bad} load nahi hue` : '') : 'Koi font load nahi hua');
  if (ok) render();
  return first;
}
fontDb().then(db => {
  const q = db.transaction('f').objectStore('f').openCursor();
  q.onsuccess = () => { const c = q.result; if (!c) return; useFont(c.key, c.value).then(() => render()).catch(() => {}); c.continue(); };
}).catch(() => {});
$('ff').onchange = async () => {
  const name = await uploadFont($('ff')); if (!name) return;
  $('font').value = name; $('font').onchange(); fonts();
};
$('hfadd').onclick = () => $('hfu').click();
$('hfu').onchange = async () => { const name = await uploadFont($('hfu')); if (name) fillHfFonts(name); };

let target = 'color';
const paintIt = v => {
  if (target === 'bg') return change(() => setAt('bgs', page, v));
  const o = cur(); if (!o || o.type === 'image') return alert('Select a text box or shape first');
  change(() => o.color = v);
};
let kh=0,ks=0,kv=0;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,+v||0));
const hsv2rgb=(h,s,v)=>[5,3,1].map(n=>{const k=(n+h/60)%6;return Math.round(255*v/100*(1-s/100*Math.max(0,Math.min(k,4-k,1))))});
