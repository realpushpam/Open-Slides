function draw(p, k, edit) {
  const pg = document.createElement('div');
  pg.className = 'page';
  if (doc.studio?.watermark) { pg.classList.add('wm'); pg.dataset.wm = doc.studio.watermark; }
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

  const foot = (t, css) => {
    const d = document.createElement('div');
    d.textContent = t;
    d.style.cssText = 'position:absolute;bottom:10px;pointer-events:none;' + css;
    Object.assign(d.style, { fontSize: (doc.hfSize || 14) + 'px', color: doc.hfColor || '#666666', fontFamily: family(doc.hfFont || 'sans-serif'), fontWeight: parseInt(doc.hfWeight || '400'), fontStyle: (doc.hfWeight || '').endsWith('i') ? 'italic' : 'normal' });
    pg.appendChild(d);
  };
  if (!doc.hfOff?.[p]) {
    if (doc.header) foot(doc.header, 'top:10px;bottom:auto;left:20px;right:20px;text-align:' + (doc.headerAlign || 'left'));
    if (doc.footer) foot(doc.footer, 'left:20px');
    const date = doc.dateMode === 'auto' ? new Date().toLocaleDateString('en-IN') : doc.dateMode === 'fixed' ? doc.dateText : '';
    if (date) foot(date, 'left:0;right:0;text-align:center');
    if (doc.num) foot(p + 1, 'right:20px');
  }
  if (edit && grid) {
    pg.style.backgroundImage = 'linear-gradient(#0001 1px,transparent 1px),linear-gradient(90deg,#0001 1px,transparent 1px)';
    pg.style.backgroundSize = '20px 20px';
  }
  return pg;
}

