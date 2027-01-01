(() => {
  const M = () => Math.round(doc.w * .08), H = document.createElement.bind(document);
  const btn = (label, f) => { const b = H('button'); b.textContent = label; b.onclick = f; return b; };
  const clean = html => {
    const t = H('template'); t.innerHTML = html || '';
    t.content.querySelectorAll('*').forEach(e => {
      if (!/^(DIV|P|BR|SPAN|B|I|U|S|STRIKE|STRONG|EM|FONT)$/.test(e.tagName)) return e.remove();
      [...e.attributes].forEach(a => { if (!/^(style|color|face)$/.test(a.name) || /url\(/i.test(a.value)) e.removeAttribute(a.name); });
    });
    return t.innerHTML;
  };
  const bodyObj = () => ({ type: 'text', body: true, text: '', html: '', sync: '', font: nextFont, size: 24, color: '#1f1f1f', x: M(), y: M(), w: doc.w - 2 * M(), h: doc.h - 2 * M() });
  const htmlOf = o => { if (o.html && o.sync === o.text) return clean(o.html); const d = H('div'); d.innerText = o.text || ''; return d.innerHTML; };
  const keep = (o, el) => { o.html = el.innerHTML; o.text = o.sync = el.innerText; };

  // old text boxes -> page text (table cells stay)
  function migrate() {
    doc.pages.forEach((p, n) => {
      const old = p.filter(o => o.type === 'text' && !o.body && !o.border).sort((a, b) => a.y - b.y);
      if (!old.length) return;
      let body = p.find(o => o.body); if (!body) p.unshift(body = bodyObj());
      const wrap = H('div'); wrap.innerHTML = htmlOf(body);
      old.forEach(o => {
        const d = H('div'); d.innerText = o.text;
        Object.assign(d.style, { fontSize: (o.size || 24) + 'px', color: /^#/.test(o.color) ? o.color : '', fontFamily: family(o.font), fontWeight: o.weight || (o.bold ? 700 : 400), fontStyle: o.italic ? 'italic' : '', textAlign: o.align || '' });
        wrap.append(d); p.splice(p.indexOf(o), 1);
      });
      body.html = wrap.innerHTML; body.text = body.sync = wrap.textContent;
      if (n === page) sel = null;
    });
  }

  const base = draw;
  draw = (p, k, edit) => {
    const pg = base(p, k, edit), els = pg.querySelectorAll('.o');
    (doc.pages[p] || []).forEach((o, i) => {
      const el = els[i]; if (!o.body || !el) return;
      el.classList.remove('t', 'sel'); el.classList.add('body'); el.onpointerdown = el.ondblclick = null;
      el.innerHTML = htmlOf(o);
      Object.assign(el.style, { width: o.w + 'px', height: doc.h - 2 * M() + 'px', maxWidth: 'none', overflow: 'hidden', overflowWrap: 'anywhere' });
      pg.querySelector('.empty-hint')?.remove();
    });
    return pg;
  };

  const texts = el => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), a = []; while (w.nextNode()) a.push(w.currentNode); return a; };
  const point = (el, n) => { for (const t of texts(el)) { if (n <= t.length) return [t, n]; n -= t.length; } return [el, el.childNodes.length]; };
  const offset = (el, node, at) => { const r = document.createRange(); r.selectNodeContents(el); r.setEnd(node, at); return r.toString().length; };
  const select = (el, a, b = a) => { const r = document.createRange(); r.setStart(...point(el, a)); r.setEnd(...point(el, b)); getSelection().removeAllRanges(); getSelection().addRange(r); };

  // move overflow to following pages
  function reflow(p) {
    for (; p < doc.pages.length && p < 500; p++) {
      const o = doc.pages[p].find(x => x.body); if (!o) return;
      const pg = draw(p, 1, false); pg.style.cssText += ';position:fixed;left:-9999px;top:0;visibility:hidden';
      document.body.append(pg);
      const el = pg.querySelector('.body');
      if (el.scrollHeight <= el.clientHeight + 2) { pg.remove(); continue; }
      const limit = el.getBoundingClientRect().bottom - 4, all = el.textContent, r = document.createRange();
      let lo = 0, hi = all.length;
      while (lo < hi) {
        const m = (lo + hi) >> 1, [t, i] = point(el, m + 1);
        r.setStart(t, Math.max(0, i - 1)); r.setEnd(t, i);
        if (r.getBoundingClientRect().bottom > limit) hi = m; else lo = m + 1;
      }
      const space = Math.max(all.lastIndexOf(' ', lo), all.lastIndexOf('\n', lo));
      if (space > 0 && lo - space < 40) lo = space + 1;
      if (!lo || lo >= all.length) { pg.remove(); continue; }
      r.setStart(...point(el, lo)); r.setEnd(el, el.childNodes.length);
      const tail = H('div'); tail.append(r.extractContents()); keep(o, el); o.text = o.sync = el.textContent; pg.remove();
      let next = doc.pages[p + 1]?.find(x => x.body);
      if (!next) { slideInsert(p + 1, doc.bgs?.[p] || null, null); next = { ...o, html: '', text: '', sync: '' }; doc.pages.splice(p + 1, 0, [next]); }
      next.html = tail.innerHTML + htmlOf(next); next.text = next.sync = tail.textContent + next.text;
    }
  }

  let saved = null;
  function editBody() {
    let i = doc.pages[page].findIndex(o => o.body);
    if (i < 0) { snap(); doc.pages[page].unshift(bodyObj()); i = 0; }
    sel = i; render();
    const el = $('wrap').querySelector(`.o[data-idx="${sel}"]`), o = cur();
    if (!el || !o?.body) return;
    editLive(el, o); el.contentEditable = 'true'; el.style.overflow = 'hidden';
    let typed = false;
    el.onpaste = e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); };
    el.oninput = () => {
      if (!typed) { snap(); typed = true; }
      keep(o, el);
      if (el.scrollHeight > el.clientHeight + 2) {
        const s = getSelection(); let at = offset(el, s.focusNode, s.focusOffset);
        el.onblur = el.oninput = null; isEditing = false;
        reflow(page);
        const len = o.text.length;
        if (at >= len && doc.pages[page + 1]) { page++; at -= len; }
        const ne = editBody(); if (ne) select(ne, at);
      }
      store();
    };
    return el;
  }
  document.addEventListener('selectionchange', () => {
    const s = getSelection(), el = document.querySelector('#wrap .body[contenteditable]');
    if (el && s.rangeCount && el.contains(s.anchorNode)) {
      const r = s.getRangeAt(0);
      saved = r.collapsed ? null : { page, a: offset(el, r.startContainer, r.startOffset), b: offset(el, r.endContainer, r.endOffset) };
    }
  });
  // apply to selected part only; false = nothing selected
  function partial(cmd, val) {
    const s = saved; if (!s || s.page !== page) return false;
    const el = editBody(); if (!el) return false;
    const o = cur(); snap(); select(el, s.a, s.b);
    document.execCommand('styleWithCSS', false, cmd !== 'fontSize');
    document.execCommand(cmd, false, cmd === 'fontSize' ? 7 : val);
    if (cmd === 'fontSize') el.querySelectorAll('font[size="7"]').forEach(f => { f.removeAttribute('size'); f.style.fontSize = val + 'px'; f.querySelectorAll('[style]').forEach(c => c.style.fontSize = ''); });
    keep(o, el); el.blur(); store(); saved = s; return true;
  }
  const whole = f => { const o = cur(); if (o?.type === 'text') change(() => { f(o); if (o.body) { const d = H('div'); d.innerHTML = htmlOf(o); d.querySelectorAll('[style]').forEach(c => { if (f.prop) c.style[f.prop] = ''; }); o.html = d.innerHTML; o.sync = o.text; } }); };
  const styled = (prop, f) => { f.prop = prop; whole(f); };
  setSize = v => partial('fontSize', v) || styled('fontSize', o => o.size = v);
  $('size').onchange = () => setSize(+$('size').value);
  $('font').onchange = () => { const v = $('font').value; nextFont = v; $('fbtn').textContent = v + ' ▾'; family(v); partial('fontName', v) || styled('fontFamily', o => o.font = v); };
  $('cbtn').onclick = () => { const o = cur(); if (!o) return alert('Select text or a shape first'); pick(o.color, c => (o.type === 'text' && partial('foreColor', c)) || (o.type === 'text' ? styled('color', t => t.color = c) : change(() => cur().color = c))); };
  for (const [id, cmd] of [['bold', 'bold'], ['italic', 'italic'], ['underline', 'underline'], ['strike', 'strikeThrough']]) { const f = C[id][2]; C[id][2] = () => partial(cmd) || f(); }
  const popup = (items, x = 8, y = 90) => {
    const p = $('pop'); p.replaceChildren(...items); p.dataset.n = 'x'; p.hidden = false; p.style.maxHeight = '70vh';
    p.style.left = Math.max(4, Math.min(x, innerWidth - p.offsetWidth - 4)) + 'px'; p.style.top = Math.max(4, Math.min(y, innerHeight - p.offsetHeight - 4)) + 'px';
  };
  const item = (label, f) => btn(label, () => { $('pop').hidden = true; f(); });
  const hl = c => partial('hiliteColor', c) || styled('backgroundColor', o => o.hl = c === 'transparent' ? '' : c);
  C.hl[2] = () => popup([['Yellow', '#fff59d'], ['Green', '#b9f6ca'], ['Blue', '#b3e5fc'], ['Pink', '#f8bbd0'], ['Orange', '#ffcc80'], ['None', 'transparent']].map(([n, c]) => { const b = item(n, () => hl(c)); b.style.borderLeft = '18px solid ' + c; return b; }));
  document.querySelectorAll('[data-c]').forEach(b => { if (C[b.dataset.c]) b.onclick = e => { e.stopPropagation(); C[b.dataset.c][2](); }; });

  // freehand
  function drawMode() {
    $('ink')?.remove(); $('inkbar')?.remove(); document.activeElement.blur(); sel = null; render();
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), bar = H('div');
    svg.id = 'ink'; svg.classList.add('o'); svg.setAttribute('viewBox', `0 0 ${doc.w} ${doc.h}`); bar.id = 'inkbar';
    let color = '#d32f2f', line = null, box_ = [1e9, 1e9, -1e9, -1e9];
    const style = H('select'); ['Pen', 'Marker', 'Dashed', 'Calligraphy'].forEach(n => style.add(new Option(n)));
    const size = H('input'); size.type = 'range'; size.min = 1; size.max = 40; size.value = 4;
    svg.onpointerdown = e => {
      if (!e.isPrimary) return; svg.setPointerCapture(e.pointerId);
      line = document.createElementNS(NS, 'polyline');
      const s = style.value, w = +size.value;
      for (const [k, v] of Object.entries({ fill: 'none', stroke: color, 'stroke-width': s === 'Marker' ? w * 3 : w, 'stroke-opacity': s === 'Marker' ? .4 : 1, 'stroke-linecap': s === 'Calligraphy' ? 'square' : 'round', 'stroke-linejoin': s === 'Calligraphy' ? 'bevel' : 'round', 'stroke-dasharray': s === 'Dashed' ? `${w * 3} ${w * 2}` : 'none', points: '' })) line.setAttribute(k, v);
      svg.append(line); svg.onpointermove(e);
    };
    svg.onpointermove = e => {
      if (!line || !e.isPrimary) return;
      const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / scale, y = (e.clientY - r.top) / scale, pad = +line.getAttribute('stroke-width');
      line.setAttribute('points', line.getAttribute('points') + ` ${x.toFixed(1)},${y.toFixed(1)}`);
      box_ = [Math.min(box_[0], x - pad), Math.min(box_[1], y - pad), Math.max(box_[2], x + pad), Math.max(box_[3], y + pad)];
    };
    svg.onpointerup = svg.onpointercancel = () => line = null;
    const done = () => {
      if (svg.childNodes.length) {
        const [x, y, x2, y2] = box_, w = x2 - x, h = y2 - y;
        const src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="${NS}" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}">${svg.innerHTML}</svg>`);
        change(() => doc.pages[page].push({ type: 'image', name: 'Drawing', src, x, y, w, h, color: '' }));
      }
      svg.remove(); bar.remove();
    };
    const cb = btn('Color', () => pick(color, c => { color = c; cb.style.background = c; })); cb.style.background = color;
    bar.append(style, cb, size, btn('Undo', () => svg.lastChild?.remove()), btn('Done', done));
    $('wrap').append(svg); document.body.append(bar);
  }

  // image watermark: a normal object, mirrored to every page
  const wmInput = H('input'); wmInput.type = 'file'; wmInput.accept = 'image/*';
  wmInput.onchange = () => {
    const f = wmInput.files[0]; wmInput.value = ''; if (!f) return;
    const r = new FileReader();
    r.onload = () => change(() => {
      doc.pages.forEach((p, n) => doc.pages[n] = p.filter(o => !o.wm));
      const s = Math.min(doc.w, doc.h) / 2;
      doc.pages[page].push({ type: 'image', name: 'Watermark', wm: true, src: r.result, color: '', alpha: .2, x: (doc.w - s) / 2, y: (doc.h - s) / 2, w: s, h: s });
      sel = doc.pages[page].length - 1;
    });
    r.readAsDataURL(f);
  };
  const del = C.del[2];
  C.del[2] = () => cur()?.wm ? change(() => { doc.pages.forEach((p, n) => doc.pages[n] = p.filter(o => !o.wm)); sel = null; }) : del();
  const syncWm = () => {
    const w = doc.pages[page]?.find(o => o.wm) || doc.pages.flat().find(o => o.wm); if (!w) return;
    doc.pages.forEach(p => { const i = p.findIndex(o => o.wm); if (i < 0) p.push({ ...w }); else if (p[i] !== w) p[i] = { ...w }; });
  };

  // projects
  const db = new Promise((ok, no) => { const q = indexedDB.open('openslides-projects', 1); q.onupgradeneeded = () => q.result.createObjectStore('p', { keyPath: 'id' }); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
  const run = async (mode, f) => { const d = await db; return new Promise((ok, no) => { const t = d.transaction('p', mode), r = f(t.objectStore('p')); t.oncomplete = () => ok(r.result); t.onerror = () => no(t.error); }); };
  let last = '';
  const persist = () => {
    doc.id ||= Date.now().toString(36);
    const data = JSON.stringify(doc); if (data === last) return Promise.resolve();
    last = data; store(); return run('readwrite', s => s.put({ id: doc.id, t: Date.now(), data }));
  };
  const load = d => { doc = d; last = ''; past = []; future = []; page = 0; sel = null; saved = null; $('doc-title').value = doc.title; $('home')?.remove(); render(); };
  async function home() {
    document.activeElement.blur(); await persist();
    const list = (await run('readonly', s => s.getAll())).sort((a, b) => b.t - a.t);
    $('home')?.remove();
    const h = H('div'); h.id = 'home';
    const box = (c, ...k) => { const e = H('div'); e.className = c; e.append(...k); return e; };
    const text = (t, v) => { const e = H(t); e.textContent = v; return e; };
    const make = btn('＋ New presentation', () => load({ ...blank(), w: 794, h: 1122 })); make.className = 'home-new';
    const grid = box('home-grid');
    h.append(box('home-head', text('h1', 'Your projects'), btn('Close', () => h.remove())), make, grid);
    if (!list.length) grid.append(text('p', 'No projects yet. Tap New presentation to start.'));
    list.forEach(rec => {
      const d = JSON.parse(rec.data), n = d.pages?.length || 1;
      const put = x => run('readwrite', s => s.put({ id: x.id, t: Date.now(), data: JSON.stringify(x) })).then(home);
      const paper = text('span', d.title); paper.style.aspectRatio = d.w + ' / ' + d.h; paper.style.background = d.bgs?.[0] || d.bg || '#fff';
      const open = H('button'); open.className = 'home-open'; open.onclick = () => load(d);
      open.append(box('home-thumb', paper), text('strong', d.title), text('small', n + (n > 1 ? ' pages, ' : ' page, ') + new Date(rec.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })));
      grid.append(box('home-card', open, box('home-acts',
        btn('Rename', () => { const v = prompt('Name', d.title); if (!v) return; d.title = v; if (d.id === doc.id) { doc.title = v; $('doc-title').value = v; } put(d); }),
        btn('Duplicate', () => put({ ...d, id: Date.now().toString(36), title: d.title + ' copy' })),
        btn('Delete', async () => { if (!confirm('Delete \"' + d.title + '\"?')) return; await run('readwrite', s => s.delete(d.id)); if (d.id === doc.id) { doc = blank(); last = ''; $('doc-title').value = doc.title; page = 0; sel = null; render(); } home(); }))));
    });
    document.body.append(h);
  }

  const more = () => popup(['home', 'preview', 'store', 'save', 'open', 'addfont', 'theme', 'draw', 'wmimg', 'ins', 'docu', 'view', 'hist'].map(k => item(C[k][0], C[k][2])), innerWidth, 90);
  Object.assign(C, {
    home: ['Home (projects)', 'home', home], store: ['Save project', 'save', () => persist().then(() => alert('Saved'))],
    addfont: ['Add font file (.ttf, .otf)', 'upload_file', () => $('ff').click()],
    draw: ['Draw / Handwriting', 'draw', drawMode], wmimg: ['Image watermark', 'branding_watermark', () => wmInput.click()],
    more: ['More', 'more_horiz', () => setTimeout(more, 0)]
  });
  C.save[0] = 'Export project (JSON)'; C.open[0] = 'Import project (JSON)';
  for (const [k, n] of [['obj', 'Object tools'], ['img', 'Image tools'], ['lay', 'Layers'], ['ins', 'Extras'], ['docu', 'Documents'], ['view', 'Guides'], ['hist', 'History']]) C[k] = [n, 'tune', () => showSection(k)];
  ['ins', 'docu', 'view', 'hist'].forEach(k => $('menu').querySelector(`[data-tab="${k}"]`).hidden = true);
  const mb = btn('More', e => { e.stopPropagation(); more(); }); $('menu').append(mb);

  // tap: type on blank page, tools on object
  const startType = (x, y) => {
    let el = editBody(); if (!el || x === undefined) return;
    const end = document.createRange(); end.selectNodeContents(el);
    const rects = end.getClientRects(), bottom = el.textContent ? rects[rects.length - 1]?.bottom : el.getBoundingClientRect().top;
    const lines = Math.floor((y - bottom) / (24 * 1.35 * scale));
    if (lines > 0) { for (let i = 0; i <= lines; i++) el.append(H('br')); el.oninput(); el = document.querySelector('#wrap .body[contenteditable]'); if (!el) return; }
    const r = document.caretRangeFromPoint?.(x, y);
    if (r && el.contains(r.startContainer)) { getSelection().removeAllRanges(); getSelection().addRange(r); }
  };
  C.text = ['Type on page', 'title', () => startType()];
  document.querySelectorAll('button[title="Text Box"]').forEach(b => { b.title = 'Type on page'; b.onclick = C.text[2]; });
  function objPop(i, x, y) {
    sel = i; render(); const o = cur(); if (!o) return;
    const list = [item('Duplicate', C.dup[2]), item('Delete', C.del[2]), item('Rotate', C.rr[2]), item('Bring to front', C.front[2]), item('Lock / Unlock', C.lock[2]), item('All tools', C.obj[2])];
    const op = H('input'); op.type = 'range'; op.min = 5; op.max = 100; op.value = (o.alpha ?? 1) * 100; op.setAttribute('aria-label', 'Opacity');
    op.onchange = () => change(() => cur().alpha = op.value / 100);
    if (o.type === 'text') list.unshift(item('Edit text', () => editLive($('wrap').querySelector(`.o[data-idx="${sel}"]`), cur())));
    popup([...list, op], x, y + 12);
  }
  let down = null;
  $('wrap').addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, o: e.target.closest('.o'), skip: e.target.closest('.h,#ink') }; }, true);
  $('wrap').addEventListener('pointerup', e => {
    const d = down; down = null;
    if (!d || d.skip || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || d.o?.isContentEditable) return;
    const i = d.o ? +d.o.dataset.idx : -1, hit = doc.pages[page][i];
    if (hit && !hit.body) setTimeout(() => objPop(i, e.clientX, e.clientY), 50);
    else setTimeout(() => startType(e.clientX, e.clientY), 0);
  }, true);

  const oldRender = render;
  render = () => {
    migrate(); syncWm();
    if (!document.querySelector('.body[contenteditable]')) doc.pages.forEach((p, n) => { if (p.some(o => o.body)) reflow(n); });
    oldRender(); persist().catch(() => {});
  };
  setInterval(() => persist().catch(() => {}), 3000);
  const back = appBack;
  window.appBack = () => { const x = $('pv') || $('home') || $('ink'); if (x) { x.remove(); $('pv-x')?.remove(); $('inkbar')?.remove(); return true; } return back(); };

  // custom icons (icons/<name>.svg) and bundled fonts (fonts/)
  const skin = sp => { const n = sp.textContent.trim(), im = new Image(); im.onload = () => sp.replaceChildren(im); im.src = `icons/${n}.svg`; };
  const oldIco = ico; ico = n => { const sp = oldIco(n); skin(sp); return sp; };
  document.querySelectorAll('.material-symbols-outlined').forEach(skin);
  (window.APP_FONTS || []).forEach(file => { const n = file.replace(/\.\w+$/, ''); new FontFace(n, `url("fonts/${file}")`).load().then(f => { document.fonts.add(f); mine.add(n); $('font').add(new Option(n, n)); }).catch(() => {}); });
  render(); home();
})();
