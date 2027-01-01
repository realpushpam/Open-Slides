const HF_KEYS = ['hl', 'hc', 'hr', 'fl', 'fc', 'fr'];
const PN_FORMATS = ['{n}', 'Page {n}', '{n} / {total}', 'Page {n} of {total}', '- {n} -', '{roman}'];

// six header/footer sections; older projects are converted from header/footer/date/num
function hfSlots(d) {
  if (d.hf) return d.hf;
  const s = {};
  if (d.header) s['h' + (d.headerAlign || 'left')[0]] = { type: 'text', value: d.header };
  if (d.footer) s.fl = { type: 'text', value: d.footer };
  if (d.dateMode) s.fc = { type: 'date', value: d.dateMode === 'fixed' ? d.dateText || '' : '' };
  if (d.num) s.fr = { type: 'num' };
  return s;
}
function roman(n) {
  let r = '';
  for (const [v, t] of [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']]) while (n >= v) { r += t; n -= v; }
  return r;
}
function hfText(slot, p) {
  if (!slot?.type) return '';
  if (slot.type === 'date') return slot.value || new Date().toLocaleDateString('en-IN');
  const start = doc.pnStart ?? 1, n = p + start;
  const t = slot.type === 'num' ? doc.pnFormat || '{n}' : slot.value || '';
  return t.replace(/\{date\}/g, new Date().toLocaleDateString('en-IN')).replace(/\{n\}/g, n).replace(/\{total\}/g, doc.pages.length + start - 1).replace(/\{roman\}/g, roman(n) || n);
}
// one item of the header/footer canvas (sx, sy fit it to the current page size)
function tplNode(item, p, sx, sy = sx) {
  const d = document.createElement('div');
  d.className = 'tpl-node';
  Object.assign(d.style, { position: 'absolute', pointerEvents: 'none', left: item.x * sx + 'px', top: item.y * sy + 'px', width: item.w * sx + 'px' });
  if (item.type === 'image') {
    const m = new Image(); m.src = item.src; m.draggable = false;
    m.style.cssText = 'display:block;width:100%;height:100%;pointer-events:none';
    d.style.height = item.h * sx + 'px'; m.style.opacity = item.alpha ?? 1;
    d.append(m);
  } else {
    const t = document.createElement('div');
    t.textContent = hfText({ type: 'text', value: item.text }, p);
    Object.assign(t.style, { fontSize: item.size * sx + 'px', color: item.color, fontFamily: family(item.font), fontWeight: item.weight || (item.bold ? 700 : 400), fontStyle: item.italic ? 'italic' : 'normal', textAlign: item.align, lineHeight: 1.3, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', minHeight: '1.3em' });
    d.append(t);
  }
  return d;
}
function drawHF(pg, p) {
  if (doc.hfOff?.[p]) return;
  const t = doc.tpl;
  t?.items.forEach(item => pg.appendChild(tplNode(item, p, doc.w / t.W, doc.h / t.H)));
  // same side margins as the page text; centred inside the top / bottom margin
  const slots = hfSlots(doc), M = Math.round(doc.w * .08), W = doc.w - 2 * M;
  HF_KEYS.forEach(key => {
    const t = hfText(slots[key], p); if (!t) return;
    const row = key[0], col = 'lcr'.indexOf(key[1]);
    const alone = !HF_KEYS.some(k => k !== key && k[0] === row && hfText(slots[k], p));
    const d = document.createElement('div');
    d.className = 'hf-slot'; d.dataset.slot = key; d.textContent = t;
    Object.assign(d.style, {
      position: 'absolute', pointerEvents: 'none', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap', lineHeight: 1.3,
      [row === 'h' ? 'top' : 'bottom']: '0', height: M + 'px', display: 'flex', flexDirection: 'column', justifyContent: 'center',
      left: M + (alone ? 0 : col * W / 3) + 'px', width: (alone ? W : W / 3) + 'px',
      textAlign: ['left', 'center', 'right'][col],
      fontSize: (doc.hfSize || 14) + 'px', color: doc.hfColor || '#666666', fontFamily: family(doc.hfFont || 'sans-serif'),
      fontWeight: parseInt(doc.hfWeight || '400'), fontStyle: (doc.hfWeight || '').endsWith('i') ? 'italic' : 'normal'
    });
    pg.appendChild(d);
  });
}

const WM_DEFAULT = { mode: '', text: '', color: '#808080', textSize: 64, textAlpha: .15, angle: -30, img: '', imgSize: 50, imgAlpha: .2, pos: 'center' };

// older projects: image watermark object on every page, and/or studio.watermark text
function upgradeWatermark() {
  const old = doc.pages.flat().find(o => o.wm), text = doc.studio?.watermark;
  if (!old && !text) return;
  const w = { ...WM_DEFAULT, ...doc.wm };
  if (old) { w.img = old.src; w.imgAlpha = old.alpha ?? .2; w.imgSize = Math.round(old.w / Math.min(doc.w, doc.h) * 100); doc.pages.forEach((p, n) => doc.pages[n] = p.filter(o => !o.wm)); sel = null; }
  if (text) { w.text = text; doc.studio.watermark = ''; }
  w.mode = w.img && w.text ? 'both' : w.img ? 'image' : 'text';
  doc.wm = w;
}
function drawWatermark(pg) {
  const w = { ...WM_DEFAULT, ...doc.wm };
  const img = w.img && (w.mode === 'image' || w.mode === 'both'), text = w.text && (w.mode === 'text' || w.mode === 'both');
  if (!img && !text) return;
  const layer = document.createElement('div');
  layer.className = 'wm-layer';
  const [v, h] = { center: ['center', 'center'], top: ['flex-start', 'center'], bottom: ['flex-end', 'center'], tl: ['flex-start', 'flex-start'], tr: ['flex-start', 'flex-end'], bl: ['flex-end', 'flex-start'], br: ['flex-end', 'flex-end'] }[w.pos] || ['center', 'center'];
  layer.style.cssText = `position:absolute;inset:0;display:flex;flex-direction:column;gap:12px;padding:40px;box-sizing:border-box;pointer-events:none;justify-content:${v};align-items:${h}`;
  if (img) {
    const m = new Image(), s = Math.min(doc.w, doc.h) * w.imgSize / 100;
    m.src = w.img; m.style.cssText = `width:${s}px;height:${s}px;object-fit:contain;flex:none;opacity:${w.imgAlpha}`;
    layer.appendChild(m);
  }
  if (text) {
    const t = document.createElement('div');
    t.textContent = w.text;
    t.style.cssText = `max-width:100%;text-align:center;white-space:pre-wrap;overflow-wrap:anywhere;font-weight:700;line-height:1.2;font-size:${w.textSize}px;color:${w.color};opacity:${w.textAlpha};transform:rotate(${w.angle}deg)`;
    t.style.fontFamily = family(w.font || 'Roboto');
    layer.appendChild(t);
  }
  pg.appendChild(layer);
}

function draw(p, k, edit) {
  upgradeWatermark();
  const pg = document.createElement('div');
  pg.className = 'page';
  if (edit && doc.studio?.baseline) pg.classList.add('basegrid');
  Object.assign(pg.style, {
    width: doc.w + 'px', height: doc.h + 'px',
    transform: `scale(${k})`, background: bgOff(p) ? '#ffffff' : bgOf(p)
  });

  if (edit && doc.pages[p].length === 0) {
    const h = document.createElement('div');
    h.className = 'empty-hint';
    h.innerHTML = '<span class="material-symbols-outlined" style="font-size:44px;opacity:0.4">add_circle</span><div>Tap to type</div>';
    pg.appendChild(h);
  }

  doc.pages[p].forEach((o, i) => {
    const e = document.createElement('div'), s = e.style;
    e.className = 'o';
    if (o.redacted) e.classList.add('redacted');
    Object.assign(s, {
      left: o.x + 'px', top: o.y + 'px', width: o.w + 'px', height: o.h + 'px',
      opacity: o.alpha !== undefined ? o.alpha : 1
    });

    if (o.type === 'text') {
      e.classList.add('t');
      e.textContent = o.text;
      Object.assign(s, {
        color: o.color || '#000', fontSize: (o.size || 24) + 'px',
        fontFamily: family(o.font), fontWeight: o.weight || (o.bold ? 700 : 400),
        fontStyle: o.italic ? 'italic' : 'normal',
        textDecoration: [o.underline ? 'underline' : '', o.strike ? 'line-through' : ''].filter(Boolean).join(' ') || 'none',
        textAlign: o.align || 'left', background: o.hl || 'transparent',
        lineHeight: o.lh || 1.35
      });
      if (o.color?.startsWith('linear')) {
        s.background = o.color; s.webkitBackgroundClip = s.backgroundClip = 'text';
        s.color = 'transparent'; s.caretColor = '#000';
      }
    } else if (o.type === 'image') {
      const m = new Image(); m.src = o.src; m.style.filter = adjCss(o.adj); e.appendChild(m);
    } else if (P[o.type]) {
      const c = document.createElement('div');
      c.style.cssText = 'width:100%;height:100%;pointer-events:none;';
      c.style.background = o.color; c.style.clipPath = `polygon(${P[o.type]})`;
      e.appendChild(c);
    } else {
      s.background = o.color;
      if (o.type === 'circle') s.borderRadius = '50%';
      else if (o.round) s.borderRadius = '20px';
    }

    if (o.type !== 'text' && e.firstChild) {
      e.firstChild.style.transform = `scale(${o.flipx ? -1 : 1},${o.flipy ? -1 : 1})`;
    }
    if (o.type === 'text') {
      s.overflow = 'visible'; s.overflowWrap = 'break-word';
      if (o.border) { s.height = 'auto'; s.minHeight = o.h + 'px'; }
      else { s.height = 'auto'; s.minHeight = '0'; if (!o.align || o.align === 'left') { s.width = 'max-content'; s.maxWidth = Math.max(40, doc.w - o.x) + 'px'; s.minWidth = '1em'; } }
    }
    if (o.blend) s.mixBlendMode = o.blend;
    if (o.fill < 1) {
      const hex = v => /^#[0-9a-f]{6}$/i.test(v || ''), aa = Math.round(o.fill * 255).toString(16).padStart(2, '0');
      if (o.type !== 'text' && e.firstElementChild) e.firstElementChild.style.opacity = o.fill;
      else if (hex(o.color)) s[o.type === 'text' ? 'color' : 'background'] = o.color + aa;
      else s.opacity = (o.alpha ?? 1) * o.fill;
    }
    if (o.hide) s.display = 'none';
    if (o.rot) s.transform = `rotate(${o.rot}deg)`;
    if (o.shadow) s.filter = 'drop-shadow(4px 6px 8px rgba(0,0,0,0.28))';
    if (o.border) s.border = '2px solid #000';

    if (edit) {
      e.dataset.idx = i;
      e.onpointerdown = ev => drag(ev, i, e);
      e.ondblclick = ev => { if (o.type === 'text' && !o.lock) { ev.stopPropagation(); editLive(e, o); } };
      if (i === sel) {
        e.classList.add('sel');
        const h = document.createElement('div'); h.className = 'h'; e.appendChild(h);
      }
    }
    pg.appendChild(e);
  });

  drawWatermark(pg);
  drawHF(pg, p);
  if (edit && grid) {
    pg.style.backgroundImage = 'linear-gradient(#0001 1px,transparent 1px),linear-gradient(90deg,#0001 1px,transparent 1px)';
    pg.style.backgroundSize = '20px 20px';
  }
  return pg;
}
