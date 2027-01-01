function pageSize() {
  const d = document.createElement('dialog'); d.id = 'nd';
  d.innerHTML = '<b>Page size</b><label>Width <input type="number" inputmode="decimal" step="any"></label><label>Height <input type="number" inputmode="decimal" step="any"></label><label>Unit <select><option>px</option><option>mm</option><option>cm</option><option>in</option></select></label><button class="primary">Apply</button> <button>Cancel</button>';
  d.querySelectorAll('label').forEach(l => l.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin:8px 0');
  const [w, h] = d.querySelectorAll('input'), u = d.querySelector('select'), [ok, no] = d.querySelectorAll('button');
  const show = () => { w.value = +(doc.w / PX[u.value]).toFixed(2); h.value = +(doc.h / PX[u.value]).toFixed(2); };
  u.onchange = show; show();
  no.onclick = () => d.close(); d.onclose = () => d.remove();
  ok.onclick = () => {
    const W = Math.round(w.value * PX[u.value]), Hh = Math.round(h.value * PX[u.value]);
    if (!(W >= 100 && W <= 5000 && Hh >= 100 && Hh <= 5000)) return alert('Each side must be 100 to 5000 px');
    d.close();
    change(() => {
      doc.w = W; doc.h = Hh;
      const m = Math.round(W * .08);
      doc.pages.flat().forEach(o => {
        if (o.body) Object.assign(o, { x: m, y: m, w: W - 2 * m, h: Hh - 2 * m });
        else { o.x = Math.min(o.x, W - 20); o.y = Math.min(o.y, Hh - 20); }
      });
    });
  };
  const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;margin-top:8px';
  [['16:9', 960, 540], ['A4', 794, 1122]].forEach(([name, W, Hh]) => {
    const b = document.createElement('button'); b.textContent = name; b.style.border = '1px solid var(--line)';
    b.onclick = () => { u.value = 'px'; w.value = W; h.value = Hh; ok.click(); };
    row.append(b);
  });
  const c = document.createElement('div'); c.textContent = 'Custom'; c.style.marginTop = '12px';
  d.querySelector('b').after(row, c);
  document.body.append(d); d.showModal();
}
const layout = (list, bg = null, off = null) => change(() => { slideInsert(page + 1, bg, off); doc.pages.splice(++page, 0, list); sel = null; });
const on = f => () => { const o = cur(); if (o) change(() => f(o)); };
const onText = f => () => { if (cur()?.type === 'text') on(f)(); };

function hist(from, to) { if (!from.length) return; to.push(JSON.stringify(doc)); doc = JSON.parse(from.pop()); sel = null; store(); render(); }

function present(p) {
  slide = p; const s = $('show'); s.hidden = false;
  const x = document.createElement('button');
  x.innerHTML = '<span class="material-symbols-outlined">close</span> Exit';
  x.onclick = e => { e.stopPropagation(); s.hidden = true; };
  const b = box(slide, Math.min(innerWidth / doc.w, innerHeight / doc.h), false);
  b.className = 'fx-' + (doc.tr || 'fade'); s.replaceChildren(b, x);
}
const next = d => { const p = slide + d; if (p >= doc.pages.length) $('show').hidden = true; else present(Math.max(0, p)); };
$('show').onclick = e => next(e.clientX < innerWidth / 4 ? -1 : 1);
$('present-top').onclick = () => present(0);

function saveFile() {
  const data = JSON.stringify(doc, null, 2);
  if (window.Android && Android.save) return Android.save(data);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  a.download = (doc.title || 'presentation').replace(/[^a-z0-9-_ ]/gi, '_') + '.json';
  a.click();
}
$('save-top').onclick = saveFile;

function pdf() {
  sel = null; render(); $('show').hidden = true;
  $('ps').textContent = `@page{size:${doc.w}px ${doc.h}px;margin:0}`;
  $('print').replaceChildren(...doc.pages.map((_, p) => draw(p, 1, false)));
  window.Android && Android.pdf ? Android.pdf(Math.round(doc.w * 1000 / 96), Math.round(doc.h * 1000 / 96)) : window.print();
}

const lines = (o, re, mark) => {
  const a = o.text.split('\n'), had = a.every(l => re.test(l));
  o.text = a.map((l, i) => had ? l.replace(re, '') : mark(i) + l.replace(re, '')).join('\n');
};

const C = {
  new: ['New file', 'note_add', () => { if (confirm('Start a new presentation?')) change(() => { doc = blank(); $('doc-title').value = doc.title; page = 0; sel = null; }); }],
  open: ['Open file', 'folder_open', () => $('file').click()],
  save: ['Save (.json)', 'save', saveFile],
  pdf: ['Print / PDF', 'picture_as_pdf', pdf],
  undo: ['Undo', 'undo', () => hist(past, future)],
  redo: ['Redo', 'redo', () => hist(future, past)],
  cut: ['Cut', 'content_cut', () => { if (cur()) { C.copy[2](); C.del[2](); } }],
  copy: ['Copy', 'content_copy', () => { if (cur()) { clip = JSON.parse(JSON.stringify(cur())); if (clip.text) clipHist.unshift(clip.text); renderStudioDock(); } }],
  paste: ['Paste', 'content_paste', () => { if (clip) add({ ...clip, x: clip.x + 20, y: clip.y + 20 }); }],
  dup: ['Duplicate', 'file_copy', () => { const o = cur(); if (o) add({ ...JSON.parse(JSON.stringify(o)), x: o.x + 20, y: o.y + 20 }); }],
  del: ['Delete', 'delete', () => { if (cur()) change(() => { objs().splice(sel, 1); sel = null; }); }],
  pick: ['Copy Style', 'format_paint', () => { const o = cur(); if (o) { const { type, x, y, w, h, text, src, ...st } = o; paint = st; } }],
  apply: ['Paste Style', 'imagesearch_roller', on(o => { if (paint) Object.assign(o, paint); })],
  replace: ['Find & Replace', 'find_replace', () => {
    const a = prompt('Find text:'); if (!a) return;
    const b = prompt('Replace with:'); if (b !== null) change(() => doc.pages.flat().forEach(o => { if (o.type === 'text') o.text = o.text.split(a).join(b); }));
  }],
  text: ['Text Box', 'title', () => {
    add(txt());
    setTimeout(() => { const el = $('wrap').querySelector(`.o[data-idx="${sel}"]`); if (el) editLive(el, cur()); }, 30);
  }],
  image: ['Image', 'image', () => $('img').click()],
  rect: ['Rectangle', 'rectangle', () => add({ type: 'rect' })],
  circle: ['Circle', 'circle', () => add({ type: 'circle', w: 140, h: 140 })],
  tri: ['Triangle', 'change_history', () => add({ type: 'tri', w: 160, h: 140 })],
  line: ['Line', 'horizontal_rule', () => add({ type: 'rect', w: 260, h: 4, color: '#000' })],
  table: ['Table 3×3', 'table_chart', () => change(() => {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++)
      objs().push(txt({ text: r ? 'Cell' : 'Header', x: doc.w * 0.1 + c * doc.w * 0.8 / 3, y: doc.h * 0.25 + r * 54, w: doc.w * 0.8 / 3, h: 54, size: 20, border: true, bold: !r, align: 'center' }));
  })],
  date: ['Date', 'calendar_today', () => add(txt({ text: new Date().toLocaleDateString('en-IN'), size: 20, w: 180, h: 42 }))],
  snum: ['Slide Number', 'pin', () => change(() => {
    const hf = { ...hfSlots(doc) }, used = HF_KEYS.filter(k => hf[k]?.type === 'num');
    if (used.length) used.forEach(k => delete hf[k]);
    else { const k = ['fr', 'fc', 'fl', 'hr', 'hc', 'hl'].find(k => !hf[k]); if (!k) return alert('Header/footer ke sabhi 6 section bhare hain'); hf[k] = { type: 'num' }; }
    doc.hf = hf; delete doc.num;
  })],
  footer: ['Header & Footer', 'subtitles', () => openHF()],
  bold: ['Bold', 'format_bold', onText(o => { o.bold = !o.bold; delete o.weight; })],
  italic: ['Italic', 'format_italic', onText(o => { o.italic = !o.italic; })],
  underline: ['Underline', 'format_underlined', onText(o => { o.underline = !o.underline; })],
  strike: ['Strikethrough', 'strikethrough_s', onText(o => { o.strike = !o.strike; })],
  hl: ['Highlight', 'ink_highlighter', onText(o => o.hl = o.hl ? '' : '#fff59d')],
  left: ['Align Left', 'format_align_left', onText(o => o.align = 'left')],
  center: ['Align Center', 'format_align_center', onText(o => o.align = 'center')],
  right: ['Align Right', 'format_align_right', onText(o => o.align = 'right')],
  justify: ['Justify', 'format_align_justify', onText(o => o.align = 'justify')],
  bul: ['Bullets', 'format_list_bulleted', onText(o => lines(o, /^(• |\d+\. )/, () => '• '))],
  numl: ['Numbering', 'format_list_numbered', onText(o => lines(o, /^(• |\d+\. )/, i => (i + 1) + '. '))],
  upper: ['UPPERCASE', 'match_case', onText(o => o.text = o.text.toUpperCase())],
  lower: ['lowercase', 'text_fields', onText(o => o.text = o.text.toLowerCase())],
  space: ['Line Spacing', 'format_line_spacing', onText(o => o.lh = o.lh === 1.6 ? 2.0 : o.lh === 2.0 ? 1.15 : 1.6)],
  front: ['Bring to Front', 'flip_to_front', () => { if (cur()) change(() => { const a = objs(), [o] = a.splice(sel, 1); a.push(o); sel = a.length - 1; }); }],
  back: ['Send to Back', 'flip_to_back', () => { if (cur()) change(() => { const a = objs(), [o] = a.splice(sel, 1); a.unshift(o); sel = 0; }); }],
  mid: ['Center on Slide', 'filter_center_focus', on(o => { o.x = (doc.w - o.w) / 2; o.y = (doc.h - o.h) / 2; })],
  rl: ['Rotate -15°', 'rotate_left', on(o => o.rot = ((o.rot || 0) - 15) % 360)],
  rr: ['Rotate +15°', 'rotate_right', on(o => o.rot = ((o.rot || 0) + 15) % 360)],
  fh: ['Flip Horizontal', 'flip', on(o => o.flipx = !o.flipx)],
  fv: ['Flip Vertical', 'flip', on(o => o.flipy = !o.flipy)],
  shadow: ['Shadow', 'shadow', on(o => o.shadow = !o.shadow)],
  border: ['Border', 'border_all', on(o => o.border = !o.border)],
  round: ['Rounded', 'rounded_corner', on(o => o.round = !o.round)],
  lock: ['Lock/Unlock', 'lock', on(o => o.lock = !o.lock)],
  slide: ['New Slide', 'add_box', () => layout([])],
  title: ['Title Slide', 'web_asset', () => layout([
    txt({ text: 'Click to add title', x: doc.w * 0.1, y: doc.h * 0.28, w: doc.w * 0.8, h: 90, size: 52, align: 'center', bold: true }),
    txt({ text: 'Click to add subtitle', x: doc.w * 0.1, y: doc.h * 0.52, w: doc.w * 0.8, h: 55, size: 24, align: 'center', color: '#555' })
  ])],
  content: ['Title & Content', 'article', () => layout([
    txt({ text: 'Slide Title', x: doc.w * 0.06, y: 30, w: doc.w * 0.88, h: 65, size: 38, bold: true }),
    txt({ text: '• Point 1\n• Point 2\n• Point 3', x: doc.w * 0.06, y: 120, w: doc.w * 0.88, h: doc.h - 160, size: 26 })
  ])],
  dups: ['Duplicate Slide', 'control_point_duplicate', () => layout(JSON.parse(JSON.stringify(objs())), doc.bgs?.[page] ?? null, doc.bgh?.[page] ?? null)],
  dels: ['Delete Slide', 'delete_sweep', () => { if (doc.pages.length > 1 && confirm('Delete this slide?')) change(() => { doc.bgs?.splice(page, 1); doc.bgh?.splice(page, 1); doc.hfOff?.splice(page, 1); doc.notes?.splice(page, 1); doc.pages.splice(page, 1); sel = null; }); }],
  wide: ['16:9 Widescreen', 'aspect_ratio', () => change(() => { doc.w = 960; doc.h = 540; })],
  a4: ['A4 Document', 'description', () => change(() => { doc.w = 794; doc.h = 1122; })],
  csz: ['Page Size', 'crop_free', pageSize],
  tdark: ['Dark Theme', 'dark_mode', () => change(() => { doc.bg = '#1e1e2e'; doc.bgs = []; doc.bgh = []; doc.pages.flat().forEach(o => { if (o.type === 'text') o.color = '#ffffff'; }); })],
  tblue: ['Ocean Theme', 'water', () => change(() => { doc.bg = '#0f3460'; doc.bgs = []; doc.bgh = []; doc.pages.flat().forEach(o => { if (o.type === 'text') o.color = '#ffffff'; }); })],
  tlight: ['Light Theme', 'light_mode', () => change(() => { doc.bg = '#ffffff'; doc.bgs = []; doc.bgh = []; doc.pages.flat().forEach(o => { if (o.type === 'text') o.color = '#1f1f1f'; }); })],
  zin: ['Zoom In', 'zoom_in', () => { zoom = Math.min(5, zoom * 1.2); canvas(); }],
  zout: ['Zoom Out', 'zoom_out', () => { zoom = Math.max(0.4, zoom / 1.2); canvas(); }],
  fit: ['Fit Screen', 'fit_screen', () => { zoom = 1; canvas(); }],
  grid: ['Toggle Grid', 'grid_on', () => { grid = !grid; canvas(); }],
  gsnap: ['Snap to Grid', 'grid_4x4', () => { snapOn = !snapOn; alert('Snap to grid: ' + (snapOn ? 'ON' : 'OFF')); }],
  sorter: ['Slide Sorter', 'grid_view', () => { $('main').classList.toggle('sort'); render(); }],
  start: ['From Start', 'play_circle', () => present(0)],
  here: ['From Current', 'smart_display', () => present(page)],
  auto: ['Auto Play (5s)', 'autoplay', () => { present(0); clearInterval(timer); timer = setInterval(() => { if ($('show').hidden) clearInterval(timer); else next(1); }, 5000); }],
  trfade: ['Fade', 'animation', () => change(() => doc.tr = 'fade')],
  trpush: ['Push', 'swipe_left', () => change(() => doc.tr = 'push')],
  trzoom: ['Zoom', 'zoom_in_map', () => change(() => doc.tr = 'zoom')],
  smarttypo: ['Smart Typography', 'auto_fix_high', () => change(() => doc.pages.flat().forEach(o => {
    if (o.type === 'text') o.text = o.text.replace(/--/g, '—').replace(/\.\.\./g, '…').replace(/(^|[\s(>])"/g, '$1“').replace(/"/g, '”');
  }))],
  qr: ['Insert QR Code', 'qr_code_2', () => { const t = prompt('QR text/URL:', doc.title); if (t) add({ type: 'image', name: 'QR', src: renderQrDataUrl(t), w: 160, h: 160, color: '' }); }],
  barcode: ['Insert Barcode', 'barcode', () => { const t = prompt('Barcode value:', '20261231'); if (t) add({ type: 'image', name: 'Barcode', src: renderBarcodeDataUrl(t), w: 220, h: 90, color: '' }); }],
  chart: ['Insert Chart', 'bar_chart', () => add({ type: 'image', name: 'Chart', src: renderChartDataUrl([35, 70, 52, 90], acc.startsWith('#') ? acc : '#0b57d0'), w: 280, h: 170, color: '' })],
  redact: ['Toggle Redaction', 'visibility_off', on(o => { o.redacted = !o.redacted; })],
  seal: ['Seal AES-GCM (.osarc)', 'lock', async () => {
    const p = prompt('Archive password:'); if (!p) return;
    const safe = JSON.parse(JSON.stringify(doc));
    safe.pages.forEach(pg => pg.forEach(o => { if (o.redacted) { o.text = '████'; o.src = ''; } }));
    const plain = new TextEncoder().encode(JSON.stringify(safe));
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(p), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
    const magic = new TextEncoder().encode('OSARC01\0');
    const out = new Uint8Array(magic.length + salt.length + iv.length + cipher.length);
    out.set(magic, 0); out.set(salt, magic.length); out.set(iv, magic.length + salt.length); out.set(cipher, magic.length + salt.length + iv.length);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([out])); a.download = (doc.title || 'deck') + '.osarc'; a.click();
  }],
  unseal: ['Unseal .osarc', 'lock_open', () => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.osarc';
    inp.onchange = async () => {
      const f = inp.files?.[0]; if (!f) return; const p = prompt('Password:'); if (!p) return;
      const buf = new Uint8Array(await f.arrayBuffer()), magicLen = 8;
      const salt = buf.slice(magicLen, magicLen + 16), iv = buf.slice(magicLen + 16, magicLen + 28), cipher = buf.slice(magicLen + 28);
      const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(p), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
      change(() => { doc = fix(JSON.parse(new TextDecoder().decode(plain))); $('doc-title').value = doc.title; page = 0; sel = null; });
    };
    inp.click();
  }]
};

'diamond:Diamond:diamond penta:Pentagon:pentagon hexa:Hexagon:hexagon star:Star:star arrow:Arrow Right:arrow_forward larrow:Arrow Left:arrow_back plus:Plus:add bubble:Speech Bubble:chat_bubble'.split(' ').forEach(t => {
  const [i, n, ic] = t.split(':');
  C[i] = [n, ic, () => add({ type: i, w: 160, h: 140 })];
});

const moveSlide = d => { const to = page + d; if (to < 0 || to >= doc.pages.length) return; change(() => {
  for (const k of ['bgs', 'bgh', 'hfOff', 'notes']) { const a = doc.pages.map((_, i) => doc[k]?.[i] ?? null); [a[page], a[to]] = [a[to], a[page]]; doc[k] = a; }
  [doc.pages[page], doc.pages[to]] = [doc.pages[to], doc.pages[page]]; page = to; sel = null; }); };
const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; };
let mode = pref('os_mode') || 'light', acc = pref('os_acc') || 'device';
const sys = matchMedia('(prefers-color-scheme: dark)');
