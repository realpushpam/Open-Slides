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
async function useFont(name, data) {
  const face = new FontFace(name, data); await face.load(); document.fonts.add(face);
  if (!mine.has(name)) { mine.add(name); $('font').add(new Option(name, name)); }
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
      try { await useFont(name, data); } catch (e) { bad++; continue; }
      first = first || name; ok++;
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
