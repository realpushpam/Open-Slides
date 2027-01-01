// Header / footer design canvas: drag text and images by hand, save as a page template
(() => {
  const KEY = 'os_templates';
  const M = () => Math.round(doc.w * .08);
  let tpl, on = -1, k = 1, converted = false;

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const btn = (text, f) => { const b = el('button', '', text); b.type = 'button'; b.onclick = f; return b; };
  const ui = el('dialog'); ui.id = 'tpl'; ui.setAttribute('aria-label', 'Header and footer canvas');
  const top = el('div', 'tpl-bar'), stage = el('div', 'tpl-stage'), tools = el('div', 'tpl-tools'), add = el('div', 'tpl-bar'), props = el('div', 'tpl-props');
  const imgIn = el('input'), fontIn = el('input');
  imgIn.type = fontIn.type = 'file'; imgIn.accept = 'image/*'; fontIn.accept = '.ttf,.otf,.woff,.woff2,.zip'; fontIn.multiple = true; imgIn.hidden = fontIn.hidden = true;

  // current header/footer sections become movable items
  function fromSlots() {
    const slots = hfSlots(doc), m = M(), w = Math.round((doc.w - 2 * m) / 3), size = doc.hfSize || 14;
    return HF_KEYS.filter(key => slots[key]?.type).map(key => {
      const s = slots[key], col = 'lcr'.indexOf(key[1]);
      const text = s.type === 'num' ? doc.pnFormat || '{n}' : s.type === 'date' ? s.value || '{date}' : s.value;
      return { type: 'text', text, x: m + col * w, y: Math.round(key[0] === 'h' ? (m - size * 1.3) / 2 : doc.h - (m + size * 1.3) / 2), w,
        size, color: doc.hfColor || '#666666', font: doc.hfFont || 'sans-serif', bold: parseInt(doc.hfWeight || '400') >= 600, italic: (doc.hfWeight || '').endsWith('i'), align: ['left', 'center', 'right'][col] };
    });
  }
  const scaled = (t, W, H) => (t.items || []).map(i => {
    const sx = W / (t.W || W), sy = H / (t.H || H);
    return { ...i, x: Math.round(i.x * sx), y: Math.round(i.y * sy), w: Math.round(i.w * sx), ...(i.h ? { h: Math.round(i.h * sx) } : {}) };
  });

  function openCanvas() {
    const own = doc.tpl ? scaled(doc.tpl, doc.w, doc.h) : [], old = fromSlots();
    tpl = { items: [...own, ...old] }; converted = old.length > 0; on = -1;
    past = []; view = 'all'; ui.showModal(); document.activeElement.blur(); setView('all');
  }

  let view = 'all', past = [], panX = 0;
  const views = el('div', 'tpl-bar tpl-views');
  const remember = () => { past.push(JSON.stringify(tpl.items)); if (past.length > 30) past.shift(); };
  const undo = () => { if (past.length) { tpl.items = JSON.parse(past.pop()); on = -1; paint(); } };
  const nodes = () => stage.querySelectorAll('.tpl-item');

  // stage ka size badle to sirf zoom badlo; kuch dobara nahi banta
  function fit() {
    const page = stage.querySelector('.tpl-page'); if (!page || !stage.clientWidth) return;
    const holder = page.parentElement, band = view === 'all' ? doc.h : Math.min(doc.h, Math.round(doc.w * .22));
    const wide = view === 'all' ? doc.w : doc.w / 1.6;
    k = Math.max(.05, Math.min((stage.clientWidth - 24) / wide, (stage.clientHeight - 24) / band));
    const W = Math.min(doc.w * k, stage.clientWidth - 8);
    panX = Math.max(0, Math.min(panX, doc.w * k - W));
    Object.assign(holder.style, { width: W + 'px', height: band * k + 'px' });
    page.style.transform = `translate(${-panX}px, ${view === 'foot' ? -(doc.h - band) * k : 0}px) scale(${k})`;
    page.style.setProperty('--u', 1 / k + 'px');
  }
  new ResizeObserver(fit).observe(stage);

  function mark() {
    nodes().forEach((n, i) => {
      n.classList.toggle('on', i === on); n.querySelector('.tpl-size')?.remove();
      if (i === on) n.append(el('i', 'tpl-size'));
    });
  }
  function paint() {
    const holder = el('div', 'tpl-holder'), page = el('div', 'tpl-page'), m = M();
    Object.assign(page.style, { width: doc.w + 'px', height: doc.h + 'px', background: bgOff(0) ? '#ffffff' : bgOf(0) });
    const zone = (css, label) => { const z = el('div', 'tpl-zone', label); z.style.cssText = css; page.append(z); };
    zone(`left:${m}px;right:${m}px;top:0;height:${m}px`, 'Header');
    zone(`left:${m}px;right:${m}px;bottom:0;height:${m}px`, 'Footer');
    tpl.items.forEach(item => { const n = tplNode(item, 0, 1); n.classList.add('tpl-item'); page.append(n); });
    page.append(el('div', 'tpl-gx'), el('div', 'tpl-gy'));
    holder.append(page); stage.replaceChildren(holder);
    fit(); mark(); panel();
  }

  // ungli chhoti cheez ke paas bhi lage to pakad le
  function hit(x, y) {
    let best = -1, dist = 22;
    nodes().forEach((n, i) => {
      const r = n.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      if (d < dist || (d === 0 && dist === 0)) { dist = d; best = i; }
    });
    return best;
  }
  const snapTo = (v, size, marks) => {
    for (const t of marks) for (const off of [0, size / 2, size]) if (Math.abs(v + off - t) < 7 / k) return [t - off, t];
    return [v, null];
  };
  const pts = new Map();
  let g = null;
  stage.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (e.isPrimary) { pts.clear(); g = null; }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    stage.setPointerCapture(e.pointerId);
    const dist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };
    if (pts.size === 2 && tpl.items[on]) { // do ungli: size
      if (!g?.moved) remember();
      g = { pinch: dist(), start: { ...tpl.items[on] }, moved: true, dist }; return;
    }
    if (pts.size > 1) return;
    const resize = e.target.classList.contains('tpl-size');
    const i = resize ? on : hit(e.clientX, e.clientY);
    on = i; mark(); panel();
    if (i < 0 && view !== 'all') g = { pan: panX, x: e.clientX };
    if (i >= 0) g = { x: e.clientX, y: e.clientY, start: { ...tpl.items[i] }, resize, moved: false };
  });
  stage.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (g?.pan !== undefined) { panX = g.pan - (e.clientX - g.x); return fit(); }
    const item = tpl.items[on], node = nodes()[on]; if (!g || !item || !node) return;
    const s = g.start;
    if (g.pinch) {
      if (pts.size < 2) return;
      const f = g.dist() / g.pinch;
      item.w = Math.round(Math.max(20, Math.min(doc.w, s.w * f)));
      if (item.type === 'image') { item.h = Math.round(item.w * s.h / s.w); node.style.height = item.h + 'px'; }
      else { item.size = Math.round(Math.max(6, Math.min(200, s.size * f))); node.firstChild.style.fontSize = item.size + 'px'; }
      node.style.width = item.w + 'px'; return;
    }
    const dx = (e.clientX - g.x) / k, dy = (e.clientY - g.y) / k;
    if (!g.moved) { if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 4) return; remember(); g.moved = true; }
    if (g.resize) {
      item.w = Math.round(Math.max(20, Math.min(doc.w, s.w + dx)));
      if (item.type === 'image') { item.h = Math.round(item.w * s.h / s.w); node.style.height = item.h + 'px'; }
      node.style.width = item.w + 'px'; return;
    }
    const m = M(), h = node.offsetHeight;
    const [x, gx] = snapTo(s.x + dx, item.w, [m, doc.w / 2, doc.w - m]), [y, gy] = snapTo(s.y + dy, h, [m / 2, doc.h / 2, doc.h - m / 2]);
    item.x = Math.round(Math.max(0, Math.min(doc.w - 20, x))); item.y = Math.round(Math.max(0, Math.min(doc.h - 10, y)));
    node.style.left = item.x + 'px'; node.style.top = item.y + 'px';
    const line = (sel, prop, v) => { const l = stage.querySelector(sel); l.style.display = v === null ? 'none' : 'block'; if (v !== null) l.style[prop] = v + 'px'; };
    line('.tpl-gx', 'left', gx); line('.tpl-gy', 'top', gy);
  });
  const lift = e => {
    if (!pts.delete(e.pointerId) || pts.size) return;
    stage.querySelectorAll('.tpl-gx,.tpl-gy').forEach(l => l.style.display = 'none');
    if (g?.moved) panel();
    g = null;
  };
  stage.addEventListener('pointerup', lift); stage.addEventListener('pointercancel', lift);

  function panel() {
    const item = tpl.items[on];
    if (!item) return props.replaceChildren(el('p', '', 'Kisi text ya image par tap karke drag karein'));
    const field = (label, input) => { const l = el('label', '', label); l.append(input); return l; };
    const set = (key, value) => { remember(); item[key] = value; paint(); };
    const select = (list, value, f) => { const s = el('select'); list.forEach(([v, t]) => s.add(new Option(t, v))); s.value = value; s.onchange = () => f(s.value); return s; };
    const number = (value, min, max, f) => { const n = el('input'); n.type = 'number'; n.value = value; n.min = min; n.max = max; n.onchange = () => f(Math.max(min, Math.min(max, +n.value || value))); return n; };
        const row = el('div', 'tpl-bar'), list = [];
    const place = (text, x) => row.append(btn(text, () => { set('x', Math.round(x())); }));
    place('⇤ Left', () => M()); place('↔ Center', () => (doc.w - item.w) / 2); place('Right ⇥', () => doc.w - M() - item.w);
    if (item.type === 'text') {
      const t = el('input'); t.value = item.text; t.autocomplete = 'off';
      t.oninput = () => { item.text = t.value; const n = stage.querySelectorAll('.tpl-item')[on]; n.firstChild.textContent = hfText({ type: 'text', value: t.value }, 0); };
      const fonts = [...new Set(['sans-serif', 'serif', 'monospace', 'cursive', ...mine, ...G])].map(n => [n, n]);
      const color = btn('Color', () => pick(item.color, c => set('color', c))); color.style.borderBottom = '6px solid ' + item.color;
      row.append(color, btn('A−', () => set('size', Math.max(6, item.size - 2))), btn('A+', () => set('size', Math.min(200, item.size + 2))));
      const now = (item.weight || (item.bold ? 700 : 400)) + (item.italic ? 'i' : '');
      list.push(field('Text  ({n} = page number, {total}, {date})', t), field('Font', select(fonts, item.font, v => set('font', v))),
        field('Variant', select(variantsOf(item.font), now, v => { item.italic = v.endsWith('i'); item.bold = parseInt(v) >= 600; set('weight', parseInt(v)); })),
        field('Size', number(item.size, 6, 200, v => set('size', v))),
        field('Text align', select([['left', 'Left'], ['center', 'Center'], ['right', 'Right']], item.align, v => set('align', v))));
    } else {
      const o = el('input'); o.type = 'range'; o.min = 5; o.max = 100; o.value = (item.alpha ?? 1) * 100; o.onchange = () => set('alpha', o.value / 100);
      list.push(field('Opacity', o));
    }
    const z = (text, toEnd) => row.append(btn(text, () => { remember(); const [x] = tpl.items.splice(on, 1); tpl.items[toEnd ? 'push' : 'unshift'](x); on = toEnd ? tpl.items.length - 1 : 0; paint(); }));
    z('Aage', true); z('Peeche', false);
    row.append(btn('Copy', () => { remember(); push({ ...item, y: item.y + 20 }); }), btn('Delete', () => { remember(); tpl.items.splice(on, 1); on = -1; paint(); }));
    props.replaceChildren(row, ...list);
  }

  const push = item => { remember(); tpl.items.push(item); on = tpl.items.length - 1; paint(); };
  const addText = text => push({ type: 'text', text, x: M(), y: Math.round(M() / 3), w: Math.round((doc.w - 2 * M()) / 2), size: 16, color: '#333333', font: 'Roboto', align: 'left' });

  imgIn.onchange = () => {
    const f = imgIn.files[0]; imgIn.value = ''; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const m = new Image();
      m.onload = () => {
        const iw = m.width || 300, ih = m.height || 300, s = Math.min(1, 800 / Math.max(iw, ih)), c = el('canvas');
        c.width = Math.round(iw * s); c.height = Math.round(ih * s); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height);
        const w = Math.round(doc.w * .15);
        push({ type: 'image', src: c.toDataURL('image/png'), x: M(), y: 8, w, h: Math.round(w * ih / iw), alpha: 1 });
      };
      m.onerror = () => alert('Yeh image load nahi hui');
      m.src = r.result;
    };
    r.readAsDataURL(f);
  };
  fontIn.onchange = async () => { const name = await uploadFont(fontIn); if (name && tpl.items[on]?.type === 'text') tpl.items[on].font = name; paint(); };

  // saved templates can be used again in any project
  const library = () => { try { return JSON.parse(pref(KEY)) || {}; } catch (e) { return {}; } };
  const picker = el('select');
  const fillPicker = () => {
    picker.replaceChildren(new Option('Saved template…', ''), ...Object.keys(library()).map(n => new Option(n, n)));
  };
  picker.onchange = () => {
    const t = library()[picker.value]; picker.value = '';
    if (t && (!tpl.items.length || confirm('Canvas ka design is template se badal dein?'))) { tpl.items = scaled(t, doc.w, doc.h); on = -1; paint(); }
  };
  const saveTemplate = () => {
    if (!tpl.items.length) return alert('Pehle canvas par kuch add karein');
    const name = prompt('Template ka naam:'); if (!name?.trim()) return;
    const all = { ...library(), [name.trim()]: { W: doc.w, H: doc.h, items: tpl.items } };
    pref(KEY, JSON.stringify(all));
    if (!library()[name.trim()]) return alert('Save nahi hua, storage bhar gaya hai. Choti image use karein.');
    fillPicker(); alert('Template save ho gaya');
  };

  const apply = () => {
    ui.close();
    change(() => {
      doc.tpl = { W: doc.w, H: doc.h, items: tpl.items };
      if (converted) { doc.hf = {}; ['header', 'headerAlign', 'footer', 'dateMode', 'dateText', 'num'].forEach(x => delete doc[x]); }
    });
  };

  const setView = v => { view = v; panX = 0; [...views.children].forEach(b => b.classList.toggle('on', b.dataset.v === v)); paint(); };
  [['all', 'Pura page'], ['head', 'Header zoom'], ['foot', 'Footer zoom']].forEach(([v, t]) => { const b = btn(t, () => setView(v)); b.dataset.v = v; views.append(b); });
  views.append(btn('↶ Undo', undo));
  top.append(btn('Cancel', () => ui.close()), picker, btn('Save template', saveTemplate), btn('Apply', apply));
  add.append(btn('+ Text', () => addText('Text')), btn('+ Page no.', () => addText('Page {n}')), btn('+ Date', () => addText('{date}')),
    btn('+ Image', () => imgIn.click()), btn('+ Font', () => fontIn.click()));
  tools.append(add, props);
  ui.append(top, views, stage, tools, imgIn, fontIn);
  document.body.append(ui);

  const open = btn('🎨 Canvas par design karein', () => { $('hf').close(); fillPicker(); openCanvas(); });
  open.id = 'hfcanvas';
  $('hf').querySelector('b').after(open);

  const back = window.appBack;
  window.appBack = () => { if (ui.open) { ui.close(); return true; } return back(); };
})();
