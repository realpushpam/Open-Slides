// Paragraph styles: Normal text, Title, Subtitle, Heading 1-3 (select text, then pick a style)
(() => {
  const NAMES = { normal: 'Normal text', title: 'Title', subtitle: 'Subtitle', h1: 'Heading 1', h2: 'Heading 2', h3: 'Heading 3' };
  const BASE = {
    normal: { size: 24 }, title: { size: 52 }, subtitle: { size: 30, color: '#666666' },
    h1: { size: 40 }, h2: { size: 32 }, h3: { size: 28, color: '#434343' }
  };
  const KEY = 'os_text_styles';
  const styleOf = id => ({ weight: 400, italic: false, color: '', font: '', ...BASE[id], ...doc.textStyles?.[id] });

  // split a text body into lines (same result for the live page and the saved HTML)
  function linesOf(root) {
    const lines = []; let cur = [], src = null;
    const flush = () => { if (cur.length) lines.push({ nodes: cur, src }); cur = []; };
    const walk = parent => [...parent.childNodes].forEach(n => {
      if (n.nodeName === 'DIV' || n.nodeName === 'P') {
        flush(); const up = src; src = n; walk(n); flush(); src = up;
      } else if (n.nodeName === 'BR') {
        if (cur.length) flush(); else lines.push({ nodes: [], src, br: n });
      } else cur.push(n);
    });
    walk(root); flush();
    return lines;
  }
  const lineIndex = (lines, node) => lines.findIndex(l => l.br === node || l.src === node || l.nodes.some(n => n === node || n.contains(node)));

  // remember which lines are selected (the selection is lost once a menu opens)
  let picked = null;
  document.addEventListener('selectionchange', () => {
    const el = document.querySelector('#wrap .body[contenteditable]'), s = getSelection();
    if (!el || !s.rangeCount || !el.contains(s.anchorNode)) return;
    const r = s.getRangeAt(0), lines = linesOf(el);
    const at = (box, off) => box.nodeType === 1 ? box.childNodes[Math.min(off, box.childNodes.length - 1)] || box : box;
    let from = lineIndex(lines, at(r.startContainer, r.startOffset));
    let to = r.collapsed ? from : lineIndex(lines, at(r.endContainer, Math.max(0, r.endOffset - (r.endContainer.nodeType === 1 ? 1 : 0))));
    if (from < 0) from = lines.length - 1;
    if (to < from) to = from;
    picked = { page, from, to };
  });

  const bodyOf = p => doc.pages[p]?.find(o => o.body);
  const bodyEl = p => draw(p, 1, false).querySelector('.body');

  // rewrite one page; pick(line, index) returns the style id for a line, or null to leave it
  function restyle(p, pick) {
    const o = bodyOf(p), el = o && bodyEl(p); if (!el) return;
    const out = document.createElement('div');
    linesOf(el).forEach((line, i) => {
      const d = document.createElement('div');
      d.style.cssText = line.src?.style.cssText || '';
      if (line.src?.dataset.ps) d.dataset.ps = line.src.dataset.ps;
      line.nodes.forEach(n => d.append(n));
      if (!line.nodes.length) d.append(document.createElement('br'));
      const id = pick(d, i);
      if (id) {
        const s = styleOf(id);
        d.dataset.ps = id;
        // old sizes/colours inside the line would hide the new style
        d.querySelectorAll('[style], font').forEach(c => {
          ['fontSize', 'fontFamily', 'color', 'fontWeight', 'fontStyle', 'lineHeight'].forEach(k => c.style[k] = '');
          ['size', 'color', 'face'].forEach(a => c.removeAttribute(a));
        });
        Object.assign(d.style, { fontSize: s.size + 'px', color: s.color, fontWeight: s.weight, fontStyle: s.italic ? 'italic' : 'normal', fontFamily: s.font ? family(s.font) : '' });
      }
      out.append(d);
    });
    o.html = out.innerHTML;
    o.text = o.sync = [...out.children].map(d => d.textContent).join('\n');
  }
  const restyleAll = () => doc.pages.forEach((_, p) => restyle(p, d => d.dataset.ps));

  const target = () => picked && picked.page === page && bodyOf(page) ? picked : null;
  const inPick = (t, i) => i >= t.from && i <= t.to;
  const finishTyping = () => { if (document.activeElement?.isContentEditable) document.activeElement.blur(); };

  function apply(id) {
    const t = target(); if (!t) return alert('Pehle text par tap karein ya text select karein');
    finishTyping();
    change(() => restyle(page, (d, i) => inPick(t, i) ? id : null));
  }
  // "Update to match": take the look of the selected text and use it for this style everywhere
  function update(id) {
    const t = target(); if (!t) return alert('Pehle woh text select karein jiska style lena hai');
    finishTyping();
    const live = $('wrap').querySelector('.body'), line = live && linesOf(live)[t.from];
    const node = line?.nodes.find(n => n.textContent.trim()); if (!node) return alert('Khali line se style nahi le sakte');
    let el = node; while (el.firstChild) el = el.firstChild;
    const c = getComputedStyle(el.nodeType === 1 ? el : el.parentElement);
    const font = c.fontFamily.split(',')[0].replace(/["']/g, '').trim();
    change(() => {
      doc.textStyles = { ...doc.textStyles, [id]: { size: Math.round(parseFloat(c.fontSize)), color: c.color, weight: +c.fontWeight, italic: c.fontStyle === 'italic', font } };
      doc.pages.forEach((_, p) => restyle(p, (d, i) => p === page && inPick(t, i) ? id : d.dataset.ps === id ? id : null));
    });
  }

  const options = [
    ['Save as my default styles', () => {
      const all = Object.fromEntries(Object.keys(NAMES).map(id => [id, styleOf(id)]));
      pref(KEY, JSON.stringify(all)); alert('Default styles save ho gaye');
    }],
    ['Use my default styles', () => {
      let saved = null; try { saved = JSON.parse(pref(KEY)); } catch (e) {}
      if (!saved) return alert('Pehle "Save as my default styles" karein');
      finishTyping(); change(() => { doc.textStyles = saved; restyleAll(); });
    }],
    ['Reset styles', () => { finishTyping(); change(() => { doc.textStyles = {}; restyleAll(); }); }]
  ];

  const menu = document.createElement('div'); menu.id = 'ps-menu'; menu.hidden = true;
  document.body.append(menu);
  const button = (label, f) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = f; return b; };
  const current = () => {
    const t = target(), el = t && bodyEl(page);
    return (el && linesOf(el)[t.from]?.src?.dataset.ps) || 'normal';
  };

  function open() {
    const now = current();
    const group = (label, id, actions) => {
      const head = button('', null), sub = document.createElement('div'), name = document.createElement('span');
      head.className = 'ps-row'; sub.className = 'ps-sub'; sub.hidden = true;
      name.textContent = label;
      if (id) {
        const s = styleOf(id);
        Object.assign(name.style, { fontSize: Math.min(30, Math.max(15, s.size * .65)) + 'px', color: s.color, fontWeight: s.weight, fontStyle: s.italic ? 'italic' : 'normal', fontFamily: s.font ? family(s.font) : '' });
        if (id === now) head.classList.add('on');
      }
      head.append(name);
      head.onclick = () => {
        const show = sub.hidden;
        menu.querySelectorAll('.ps-sub').forEach(x => x.hidden = true);
        sub.hidden = !show; if (show) sub.scrollIntoView({ block: 'nearest' });
      };
      sub.append(...actions.map(([text, f]) => button(text, () => { menu.hidden = true; f(); })));
      return [head, sub];
    };
    menu.replaceChildren(
      ...Object.entries(NAMES).flatMap(([id, n]) => group(n, id, [['Apply ' + n, () => apply(id)], ['Update ' + n + ' to match', () => update(id)]])),
      ...group('Options', null, options)
    );
    menu.hidden = false;
    const r = $('psbtn').getBoundingClientRect();
    menu.style.top = r.bottom + 4 + 'px';
    menu.style.left = Math.max(4, Math.min(r.left, innerWidth - menu.offsetWidth - 4)) + 'px';
    menu.style.maxHeight = innerHeight - r.bottom - 12 + 'px';
  }

  // keep the keyboard and selection while using the menu
  [menu, $('psbtn')].forEach(x => x.addEventListener('mousedown', e => e.preventDefault()));
  $('psbtn').onclick = e => { e.stopPropagation(); menu.hidden ? open() : menu.hidden = true; };
  document.addEventListener('pointerdown', e => { if (!menu.contains(e.target) && e.target !== $('psbtn')) menu.hidden = true; }, true);
})();
