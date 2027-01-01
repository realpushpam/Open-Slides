function box(p, k, edit) {
  const b = document.createElement('div');
  b.style.width = doc.w * k + 'px'; b.style.height = doc.h * k + 'px';
  b.appendChild(draw(p, k, edit));
  return b;
}

function drawGuides() {
  const gc = $('guides'), gctx = gc.getContext('2d');
  gc.width = innerWidth; gc.height = innerHeight;
  gctx.clearRect(0, 0, innerWidth, innerHeight);
  if (!activeGuides.length) return;
  const r = $('wrap').getBoundingClientRect();
  gctx.strokeStyle = '#ff2e63'; gctx.lineWidth = 1.5;
  for (const g of activeGuides) {
    gctx.beginPath();
    if (g.axis === 'x') { gctx.moveTo(r.left + g.pos * scale, r.top); gctx.lineTo(r.left + g.pos * scale, r.bottom); }
    else { gctx.moveTo(r.left, r.top + g.pos * scale); gctx.lineTo(r.right, r.top + g.pos * scale); }
    gctx.stroke();
  }
}

function canvas() {
  const a = $('area');
  scale = Math.max(0.15, Math.min(1.5, (a.clientWidth - 48) / doc.w, (a.clientHeight - 48) / doc.h)) * zoom;
  const w = $('wrap'), b = box(page, scale, true);
  w.style.width = b.style.width; w.style.height = b.style.height;
  w.replaceChildren(b);
  b.querySelectorAll('.o.t').forEach(e => { const o = doc.pages[page][e.dataset.idx]; if (o && !o.border && !o.hide) o.h = e.offsetHeight; });
  layers();
  drawGuides();
}

function thumbs() {
  const isSort = $('main').classList.contains('sort');
  const tw = isSort ? 150 : Math.max(54, $('list').clientWidth - 44);
  $('list').replaceChildren(...doc.pages.map((_, p) => {
    const t = document.createElement('div');
    t.className = 'th' + (p === page ? ' on' : '');
    const num = document.createElement('span'); num.textContent = p + 1;
    const dots = document.createElement('button');
    dots.className = 'dots'; dots.title = 'Page options'; dots.setAttribute('aria-label', 'Page ' + (p + 1) + ' options'); dots.textContent = '⋮';
    dots.onclick = e => { e.stopPropagation(); slideMenu(p, dots); };
    t.append(num, box(p, tw / doc.w, false), dots);
    t.onclick = () => { $('main').classList.remove('sort'); go(p); };
    return t;
  }));
  const add = document.createElement('button');
  add.className = 'add'; add.textContent = '+'; add.title = 'New slide'; add.setAttribute('aria-label', 'Add slide');
  add.onclick = () => { page = doc.pages.length - 1; C.slide[2](); $('list').querySelector('.th.on')?.scrollIntoView({ block: 'nearest' }); };
  $('list').append(add);
}

function slideMenu(p, anchor) {
  const m = $('pop');
  const item = (icon, label, fn, off) => { const b = document.createElement('button'); b.append(ico(icon), label); b.disabled = off; b.onclick = () => { m.hidden = true; fn(); }; return b; };
  m.replaceChildren(
    item('add_box', 'Niche page add karein', () => { page = p; layout([]); }),
    item('delete', 'Page remove karein', () => { page = p; sel = null; render(); C.dels[2](); }, doc.pages.length < 2)
  );
  m.dataset.n = 'slide'; m.hidden = false;
  const r = anchor.getBoundingClientRect();
  m.style.left = Math.max(4, Math.min(r.left, innerWidth - m.offsetWidth - 6)) + 'px';
  m.style.top = Math.max(4, Math.min(r.bottom + 2, innerHeight - m.offsetHeight - 8)) + 'px';
  m.style.maxHeight = (innerHeight - 16) + 'px';
}

function relLum(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '#000000'); const v = m ? m[1] : '000000';
  return [0, 2, 4].map(i => { let c = parseInt(v.slice(i, i + 2), 16) / 255; return c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); }).reduce((a, c, i) => a + c * [.2126, .7152, .0722][i], 0);
}
function renderStudioDock() {
  const acc = getComputedStyle(document.documentElement).getPropertyValue('--pri').trim() || '#0b57d0';
  const bg = bgOf(page);
  const ratio = ((Math.max(relLum(acc), relLum(bg)) + .05) / (Math.min(relLum(acc), relLum(bg)) + .05)).toFixed(2);
  $('st-wcag').textContent = `WCAG: ${ratio}:1 (${+ratio >= 4.5 ? 'AA/AAA' : 'Check'}) · Cites: ${doc.studio?.citations?.length || 0}`;
  $('st-clip').replaceChildren(...clipHist.slice(0, 5).map(t => {
    const b = document.createElement('button'); b.textContent = t.slice(0, 28);
    b.onclick = () => add(txt({ text: t, size: 22 })); return b;
  }));
}

function render() {
  isEditing = false;
  page = Math.max(0, Math.min(page, doc.pages.length - 1));
  if (!cur()) sel = null;
  const o = cur();
  $('side').classList.toggle('idle', !o);
  imgPanel();
  $('edit-btn-row').hidden = !(o && o.type === 'text');

  if (o) {
    for (const k of ['x', 'y', 'w', 'h']) $(k).value = Math.round(o[k]);
    if (o.type === 'text') {
      $('size').value = o.size || 24;
      $('font').value = o.font || 'Roboto';
      $('weight').value = (o.weight || (o.bold ? 700 : 400)) + (o.italic ? 'i' : '');
      for (const [b, id] of [['sbtn', 'size'], ['wbtn', 'weight']]) $(b).textContent = ($(id).selectedOptions[0]?.text || o.size) + ' ▾';
    }
  }
  $('cbtn').firstChild.style.background = o?.color || '#000000';
  $('bbtn').firstChild.style.background = bgOf(page);
  $('fbtn').textContent = ((o?.type === 'text' ? o.font : nextFont) || 'Roboto') + ' ▾';
  document.querySelectorAll('[data-c=bold],[data-c=italic],[data-c=underline],[data-c=strike]').forEach(b => {
    b.classList.toggle('on', !!(o && o[b.dataset.c]));
  });
  renderStudioDock(); canvas(); thumbs();
}

function snapBox(box_, peers, tol = 6) {
  const guides = [];
  let { x, y, w, h } = box_;
  const xs = [x, x + w / 2, x + w], ys = [y, y + h / 2, y + h];
  for (const p of peers) {
    for (const px of [p.x, p.x + p.w / 2, p.x + p.w]) {
      const hit = xs.find(v => Math.abs(v - px) <= tol);
      if (hit !== undefined) { x += px - hit; guides.push({ axis: 'x', pos: px }); break; }
    }
    for (const py of [p.y, p.y + p.h / 2, p.y + p.h]) {
      const hit = ys.find(v => Math.abs(v - py) <= tol);
      if (hit !== undefined) { y += py - hit; guides.push({ axis: 'y', pos: py }); break; }
    }
  }
  return { x, y, guides };
}

