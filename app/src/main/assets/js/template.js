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
    ui.showModal(); document.activeElement.blur(); paint();
  }

  function paint() {
    k = Math.min((stage.clientWidth - 16) / doc.w, (stage.clientHeight - 16) / doc.h);
    const holder = el('div'), page = el('div', 'tpl-page'), m = M();
    Object.assign(holder.style, { width: doc.w * k + 'px', height: doc.h * k + 'px', flex: 'none' });
    Object.assign(page.style, { width: doc.w + 'px', height: doc.h + 'px', transform: `scale(${k})`, background: bgOff(0) ? '#ffffff' : bgOf(0) });
    const zone = (css, label) => { const z = el('div', 'tpl-zone', label); z.style.cssText = css; page.append(z); };
    zone(`left:${m}px;right:${m}px;top:0;height:${m}px`, 'Header');
    zone(`left:${m}px;right:${m}px;bottom:0;height:${m}px`, 'Footer');
    tpl.items.forEach((item, i) => {
      const node = tplNode(item, 0, 1);
      node.classList.add('tpl-item'); node.style.pointerEvents = 'auto';
      if (i === on) { node.classList.add('on'); const h = el('i', 'tpl-size'); h.style.transform = `scale(${1 / k})`; node.append(h); }
      node.onpointerdown = e => drag(e, item, i, node);
      page.append(node);
    });
    page.onpointerdown = e => { if (e.target === page || e.target.classList.contains('tpl-zone')) { on = -1; paint(); } };
    holder.append(page); stage.replaceChildren(holder);
    panel();
  }

  // snap to page margins and centre so things line up exactly
  const snapTo = (v, size, marks) => {
    for (const t of marks) for (const off of [0, size / 2, size]) if (Math.abs(v + off - t) < 7) return t - off;
    return v;
  };
  function drag(e, item, i, node) {
    e.preventDefault(); e.stopPropagation();
    const resize = e.target.classList.contains('tpl-size');
    if (on !== i) { on = i; paint(); node = stage.querySelectorAll('.tpl-item')[i]; }
    const sx = e.clientX, sy = e.clientY, start = { ...item }, m = M();
    const move = ev => {
      const dx = (ev.clientX - sx) / k, dy = (ev.clientY - sy) / k;
      if (resize) {
        item.w = Math.round(Math.max(20, Math.min(doc.w, start.w + dx)));
        if (item.type === 'image') item.h = Math.round(item.w * start.h / start.w);
        node.style.width = item.w + 'px'; if (item.h) node.style.height = item.h + 'px';
      } else {
        const h = node.offsetHeight;
        item.x = Math.round(snapTo(start.x + dx, item.w, [m, doc.w / 2, doc.w - m]));
        item.y = Math.round(snapTo(start.y + dy, h, [m / 2, doc.h / 2, doc.h - m / 2]));
        item.x = Math.max(0, Math.min(doc.w - 20, item.x)); item.y = Math.max(0, Math.min(doc.h - 10, item.y));
        node.style.left = item.x + 'px'; node.style.top = item.y + 'px';
      }
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); paint(); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  function panel() {
    const item = tpl.items[on];
    if (!item) return props.replaceChildren(el('p', '', 'Kisi text ya image par tap karke drag karein'));
    const field = (label, input) => { const l = el('label', '', label); l.append(input); return l; };
    const set = (key, value) => { item[key] = value; paint(); };
    const select = (list, value, f) => { const s = el('select'); list.forEach(([v, t]) => s.add(new Option(t, v))); s.value = value; s.onchange = () => f(s.value); return s; };
    const number = (value, min, max, f) => { const n = el('input'); n.type = 'number'; n.value = value; n.min = min; n.max = max; n.onchange = () => f(Math.max(min, Math.min(max, +n.value || value))); return n; };
    const toggle = (text, key) => { const b = btn(text, () => set(key, !item[key])); if (item[key]) b.className = 'on'; return b; };
    const row = el('div', 'tpl-bar'), list = [];
    const place = (text, x) => row.append(btn(text, () => { set('x', Math.round(x())); }));
    place('⇤ Left', () => M()); place('↔ Center', () => (doc.w - item.w) / 2); place('Right ⇥', () => doc.w - M() - item.w);
    if (item.type === 'text') {
      const t = el('input'); t.value = item.text; t.autocomplete = 'off';
      t.oninput = () => { item.text = t.value; const n = stage.querySelectorAll('.tpl-item')[on]; n.firstChild.textContent = hfText({ type: 'text', value: t.value }, 0); };
      const fonts = [...new Set(['sans-serif', 'serif', 'monospace', 'cursive', ...mine, ...G])].map(n => [n, n]);
      const color = btn('Color', () => pick(item.color, c => set('color', c))); color.style.borderBottom = '6px solid ' + item.color;
      row.append(toggle('B', 'bold'), toggle('I', 'italic'), color);
      list.push(field('Text  ({n} = page number, {total}, {date})', t), field('Font', select(fonts, item.font, v => set('font', v))),
        field('Size', number(item.size, 6, 200, v => set('size', v))),
        field('Text align', select([['left', 'Left'], ['center', 'Center'], ['right', 'Right']], item.align, v => set('align', v))));
    } else {
      const o = el('input'); o.type = 'range'; o.min = 5; o.max = 100; o.value = (item.alpha ?? 1) * 100; o.onchange = () => set('alpha', o.value / 100);
      list.push(field('Opacity', o));
    }
    const z = (text, toEnd) => row.append(btn(text, () => { const [x] = tpl.items.splice(on, 1); tpl.items[toEnd ? 'push' : 'unshift'](x); on = toEnd ? tpl.items.length - 1 : 0; paint(); }));
    z('Aage', true); z('Peeche', false);
    row.append(btn('Delete', () => { tpl.items.splice(on, 1); on = -1; paint(); }));
    props.replaceChildren(row, ...list);
  }

  const push = item => { tpl.items.push(item); on = tpl.items.length - 1; paint(); };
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

  top.append(btn('Cancel', () => ui.close()), picker, btn('Save template', saveTemplate), btn('Apply', apply));
  add.append(btn('+ Text', () => addText('Text')), btn('+ Page no.', () => addText('Page {n}')), btn('+ Date', () => addText('{date}')),
    btn('+ Image', () => imgIn.click()), btn('+ Font', () => fontIn.click()));
  tools.append(add, props);
  ui.append(top, stage, tools, imgIn, fontIn);
  document.body.append(ui);

  const open = btn('🎨 Canvas par design karein', () => { $('hf').close(); fillPicker(); openCanvas(); });
  open.id = 'hfcanvas';
  $('hf').querySelector('b').after(open);

  const back = window.appBack;
  window.appBack = () => { if (ui.open) { ui.close(); return true; } return back(); };
})();
