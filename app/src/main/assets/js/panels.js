function layers() {
  const root = $('layers');
  if (!root) return;
  const a = doc.pages[page], o = cur();
  const el = (tag, cls, ...kids) => { const x = document.createElement(tag); if (cls) x.className = cls; x.append(...kids); return x; };
  const btn = (text, label, fn, off) => { const b = el('button', '', text); b.title = label; b.setAttribute('aria-label', label); b.onclick = fn; b.disabled = !!off; return b; };
  const set = (k, v) => change(() => { doc.pages[page][sel][k] = v; });
  const num = (label, key) => {
    const i = el('input'); i.type = 'number'; i.min = 0; i.max = 100; i.disabled = !o; i.setAttribute('aria-label', label);
    i.value = Math.round((o?.[key] ?? 1) * 100);
    i.onchange = () => set(key, Math.min(100, Math.max(0, +i.value || 0)) / 100);
    return el('label', '', label + ': ', i, '%');
  };
  const blend = el('select');
  ['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity']
    .forEach(m => blend.add(new Option(m[0].toUpperCase() + m.slice(1), m)));
  blend.value = o?.blend || 'normal'; blend.disabled = !o; blend.onchange = () => set('blend', blend.value);
  const move = d => { if (sel !== null && a[sel + d]) change(() => { const l = doc.pages[page]; [l[sel], l[sel + d]] = [l[sel + d], l[sel]]; sel += d; }); };
  const thumb = i => {
    const k = Math.min(46 / doc.w, 30 / doc.h), pg = draw(page, k, false);
    [...pg.children].forEach((c, j) => j === i ? c.style.display = '' : c.remove());
    pg.style.background = '#fff'; Object.assign(pg.style, { position: 'absolute', left: (46 - doc.w * k) / 2 + 'px', top: (30 - doc.h * k) / 2 + 'px' });
    return el('span', 'th2', pg);
  };
  const rows = a.map((x, i) => {
    const name = x.name || (x.type === 'text' ? (x.text || 'Text').slice(0, 30) : x.type[0].toUpperCase() + x.type.slice(1));
    const nm = btn(name, 'Select layer (double-tap to rename)', () => { if (sel !== i) { sel = x.hide ? null : i; render(); } });
    nm.className = 'nm';
    nm.ondblclick = () => { const t = prompt('Layer name', name); if (t !== null) change(() => { doc.pages[page][i].name = t; }); };
    return el('div', 'ly' + (i === sel ? ' on' : ''),
      btn(x.hide ? '◌' : '👁', x.hide ? 'Show layer' : 'Hide layer', () => change(() => { const y = doc.pages[page][i]; y.hide = !y.hide; sel = null; })),
      thumb(i), nm, x.redacted ? '█' : (x.lock || x.lockPos ? '🔒' : ''));
  }).reverse();
  const bgThumb = el('span', 'th2'); bgThumb.style.background = bgOff(page) ? '#fff' : bgOf(page);
  const bgName = btn('Background', 'Change background', () => $('bbtn').click()); bgName.className = 'nm';
  rows.push(el('div', 'ly', btn(bgOff(page) ? '◌' : '👁', 'Show or hide background', () => change(() => setAt('bgh', page, !bgOff(page)))), bgThumb, bgName));
  const lockBtn = (text, label, key) => { const b = btn(text, label, () => set(key, !o[key]), !o); if (o?.[key]) b.style.background = '#262626'; return b; };
  const scroll = root.querySelector('.list')?.scrollTop || 0;
  root.replaceChildren(
    el('div', 'tab', btn('Layers', 'Open or close layers', () => root.classList.toggle('shut'))),
    el('div', 'row1', blend, num('Opacity', 'alpha')),
    el('div', 'row1', 'Lock:', lockBtn('✥', 'Lock position', 'lockPos'), lockBtn('🔒', 'Lock all', 'lock'), num('Fill', 'fill')),
    el('div', 'list', ...rows),
    el('div', 'foot',
      btn('▲', 'Move layer up', () => move(1), !o || sel === a.length - 1),
      btn('▼', 'Move layer down', () => move(-1), !o || sel === 0),
      btn('⧉', 'Duplicate layer', () => C.dup[2](), !o),
      btn('＋', 'New text layer', () => C.text[2]()),
      btn('🗑', 'Delete layer', () => C.del[2](), !o))
  );
  root.querySelector('.list').scrollTop = scroll;
}

const UNIT = { 'hue-rotate': 'deg', blur: 'px' };
const adjCss = adj => Object.entries(adj || {}).map(([k, v]) => `${k}(${+v}${UNIT[k] || '%'})`).join(' ');
function imgPanel() {
  const o = cur(), box_ = $('imgtools');
  box_.hidden = o?.type !== 'image';
  if (box_.hidden) return;
  box_.querySelectorAll('[data-adj]').forEach(i => i.value = o.adj?.[i.dataset.adj] ?? i.defaultValue);
  $('bgback').disabled = !o.orig;
}
function cutOut(src, tol) {
  return new Promise((ok, no) => {
    const m = new Image();
    m.onerror = no;
    m.onload = () => {
      try {
        const k = Math.min(1, 1200 / Math.max(m.width, m.height)), c = document.createElement('canvas');
        const W = c.width = Math.max(1, Math.round(m.width * k)), H = c.height = Math.max(1, Math.round(m.height * k));
        const g = c.getContext('2d'); g.drawImage(m, 0, 0, W, H);
        const img = g.getImageData(0, 0, W, H), d = img.data;
        const keys = [0, W - 1, W * (H - 1), W * H - 1].map(p => [d[p * 4], d[p * 4 + 1], d[p * 4 + 2]]);
        const seen = new Uint8Array(W * H), stack = [];
        const visit = p => {
          if (seen[p]) return; seen[p] = 1;
          const i = p * 4;
          if (d[i + 3] === 0 || keys.some(c_ => Math.hypot(d[i] - c_[0], d[i + 1] - c_[1], d[i + 2] - c_[2]) <= tol)) { d[i + 3] = 0; stack.push(p); }
        };
        for (let x = 0; x < W; x++) { visit(x); visit(W * (H - 1) + x); }
        for (let y = 0; y < H; y++) { visit(W * y); visit(W * y + W - 1); }
        while (stack.length) {
          const p = stack.pop(), x = p % W;
          if (x) visit(p - 1); if (x < W - 1) visit(p + 1); if (p >= W) visit(p - W); if (p < W * (H - 1)) visit(p + W);
        }
        g.putImageData(img, 0, 0);
        ok(c.toDataURL('image/webp', 0.9));
      } catch (err) { no(err); }
    };
    m.src = src;
  });
}
$('bgrm').onclick = async () => {
  const o = cur(); if (o?.type !== 'image') return;
  try {
    const out = await cutOut(o.orig || o.src, +$('tol').value);
    change(() => { o.orig = o.orig || o.src; o.src = out; });
  } catch (err) { alert('Could not process this image'); }
};
$('bgback').onclick = () => { const o = cur(); if (o?.orig) change(() => { o.src = o.orig; delete o.orig; }); };
$('adjreset').onclick = () => { const o = cur(); if (o?.type === 'image') change(() => delete o.adj); };
let adjusting = false;
$('imgtools').querySelectorAll('[data-adj]').forEach(i => {
  i.oninput = () => {
    const o = cur(); if (o?.type !== 'image') return;
    if (!adjusting) { snap(); adjusting = true; }
    o.adj = { ...o.adj, [i.dataset.adj]: +i.value };
    canvas();
  };
  i.onchange = () => { adjusting = false; store(); render(); };
});

function fillHfFonts(selected) {
  $('hfnt').replaceChildren(...[...new Set(['sans-serif', 'serif', 'monospace', 'cursive', ...mine, ...G])].map(n => new Option(n, n)));
  $('hfnt').value = selected || 'sans-serif';
}
const hfSync = row => {
  const type = row.querySelector('select').value, i = row.querySelector('input');
  i.hidden = type !== 'text' && type !== 'date';
  i.placeholder = type === 'date' ? 'Khali = aaj ki date' : 'Text likhein';
};
$('hf').querySelectorAll('.hfs').forEach(row => row.querySelector('select').onchange = () => { row.querySelector('input').value = ''; hfSync(row); });
function openHF() {
  $('hfp').replaceChildren(...doc.pages.map((_, i) => {
    const b = document.createElement('button'); b.textContent = i + 1;
    const mark = v => { b.className = v ? 'on' : ''; b.setAttribute('aria-pressed', v); };
    mark(!!doc.hfOff?.[i]); b.onclick = () => mark(b.className !== 'on'); return b;
  }));
  fillHfFonts(doc.hfFont); $('hfw').value = doc.hfWeight || '400'; $('hfz').value = doc.hfSize || 14; hfColor(doc.hfColor || '#666666');
  const slots = hfSlots(doc);
  $('hf').querySelectorAll('.hfs').forEach(row => {
    const s = slots[row.dataset.k];
    row.querySelector('select').value = s?.type || ''; row.querySelector('input').value = s?.value || ''; hfSync(row);
  });
  $('hfpf').value = doc.pnFormat || '{n}'; $('hfps').value = doc.pnStart ?? 1;
  $('hf').showModal(); document.activeElement.blur();
}
$('hfx').onclick = () => $('hf').close();
$('hfok').onclick = () => {
  $('hf').close();
  const hf = {};
  $('hf').querySelectorAll('.hfs').forEach(row => {
    const type = row.querySelector('select').value;
    if (type) hf[row.dataset.k] = { type, value: type === 'num' ? '' : row.querySelector('input').value };
  });
  const start = parseInt($('hfps').value, 10);
  change(() => {
    ['header', 'headerAlign', 'footer', 'dateMode', 'dateText', 'num'].forEach(k => delete doc[k]);
    Object.assign(doc, { hf, pnFormat: $('hfpf').value, pnStart: start >= 0 ? start : 1, hfFont: $('hfnt').value, hfWeight: $('hfw').value, hfSize: +$('hfz').value, hfColor: $('hfc').value, hfOff: [...$('hfp').children].map(b => b.className === 'on') });
  });
};


// watermark dialog: image, text, or both
let wmImg = '';
const wmSync = () => {
  const m = $('wmm').value;
  $('wmt-box').hidden = m !== 'text' && m !== 'both';
  $('wmi-box').hidden = m !== 'image' && m !== 'both';
  $('wmprev').hidden = !wmImg; if (wmImg) $('wmprev').src = wmImg;
};
const wmColor = v => { $('wmc').value = v; $('wmc').style.background = v; };
function openWM() {
  upgradeWatermark();
  const w = { ...WM_DEFAULT, ...doc.wm };
  wmImg = w.img;
  $('wmm').value = w.mode; $('wmtx').value = w.text; wmColor(w.color);
  $('wmts').value = w.textSize; $('wmta').value = Math.round(w.textAlpha * 100); $('wman').value = w.angle;
  $('wmis').value = w.imgSize; $('wmia').value = Math.round(w.imgAlpha * 100); $('wmpos').value = w.pos;
  wmSync(); $('wmd').showModal(); document.activeElement.blur();
}
$('wmm').onchange = wmSync;
$('wmc').onclick = () => pick($('wmc').value, wmColor);
$('wmpick').onclick = () => $('wmf').click();
$('wmf').onchange = () => {
  const f = $('wmf').files[0]; $('wmf').value = ''; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    const m = new Image();
    m.onload = () => { // shrink large photos so the project stays small
      const k = Math.min(1, 1000 / Math.max(m.width, m.height)), c = document.createElement('canvas');
      c.width = Math.round(m.width * k) || 1000; c.height = Math.round(m.height * k) || 1000;
      c.getContext('2d').drawImage(m, 0, 0, c.width, c.height);
      wmImg = c.toDataURL('image/png'); wmSync();
    };
    m.onerror = () => alert('Yeh image load nahi hui');
    m.src = r.result;
  };
  r.readAsDataURL(f);
};
$('wmx').onclick = () => $('wmd').close();
$('wmok').onclick = () => {
  const mode = $('wmm').value, text = $('wmtx').value.trim();
  if ((mode === 'text' || mode === 'both') && !text) return alert('Watermark text likhein');
  if ((mode === 'image' || mode === 'both') && !wmImg) return alert('Watermark image chunein');
  $('wmd').close();
  change(() => doc.wm = { mode, text, color: $('wmc').value, textSize: +$('wmts').value, textAlpha: $('wmta').value / 100, angle: +$('wman').value, img: wmImg, imgSize: +$('wmis').value, imgAlpha: $('wmia').value / 100, pos: $('wmpos').value });
};
