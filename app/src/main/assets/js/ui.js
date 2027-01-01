function applyTheme() {
  const root = document.documentElement;
  root.dataset.mode = mode === 'auto' ? (sys.matches ? 'dark' : 'light') : mode;
  const c = acc === 'device' ? (window.Android && Android.accent ? Android.accent() : '') : acc;
  root.style.setProperty('--acc', c || '#0b57d0');
}
sys.addEventListener('change', applyTheme); applyTheme();
function themeMenu() {
  const p = $('pop');
  const item = (icon, label, on, f) => { const b = document.createElement('button'); b.append(ico(icon), label + (on ? ' ✓' : '')); b.onclick = () => { f(); applyTheme(); p.hidden = true; }; return b; };
  p.replaceChildren(
    ...[['auto', 'Auto (system)'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => item('contrast', l, mode === v, () => pref('os_mode', mode = v))),
    ...[['device', 'Wallpaper color'], ['#0b57d0', 'Blue'], ['#7b3fe4', 'Purple'], ['#0f7b4f', 'Green'], ['#c2410c', 'Orange']].map(([v, l]) => item('palette', l, acc === v, () => pref('os_acc', acc = v))));
  p.dataset.n = 'theme'; p.hidden = false; p.style.top = '52px'; p.style.left = Math.max(4, innerWidth - p.offsetWidth - 8) + 'px'; p.style.maxHeight = (innerHeight - 64) + 'px';
}
function editNotes() {
  const d = document.createElement('dialog'); d.id = 'nd';
  d.innerHTML = '<b>Speaker notes</b><textarea></textarea><button>Done</button>';
  const t = d.querySelector('textarea'); t.value = doc.notes?.[page] || '';
  d.querySelector('button').onclick = () => d.close();
  d.onclose = () => { if (t.value !== (doc.notes?.[page] || '')) change(() => setAt('notes', page, t.value)); d.remove(); };
  document.body.append(d); d.showModal();
}
Object.assign(C, {
  sup: ['Move Slide Up', 'arrow_upward', () => moveSlide(-1)],
  sdown: ['Move Slide Down', 'arrow_downward', () => moveSlide(1)],
  notes: ['Speaker Notes', 'sticky_note_2', editNotes],
  theme: ['App Theme', 'palette', themeMenu]
});
const tb = document.createElement('button'); tb.title = 'App Theme'; tb.append(ico('palette')); tb.onclick = themeMenu; $('save-top').before(tb);
let swipeX = null, swiped = false;
$('show').addEventListener('pointerdown', e => { swipeX = e.clientX; swiped = false; });
$('show').addEventListener('pointerup', e => { if (swipeX !== null && Math.abs(e.clientX - swipeX) > 50) { swiped = true; next(e.clientX < swipeX ? 1 : -1); } swipeX = null; });
$('show').addEventListener('click', e => { if (swiped) { e.stopPropagation(); swiped = false; } }, true);
$('show').style.touchAction = 'none';
window.appBack = () => {
  if ($('cmd-modal').classList.contains('open')) { openCmd(false); return true; }
  if ($('crop').open) { $('crop').close(); return true; }
  if ($('show').hidden) { if (!$('side').hidden) { showSection(null); return true; } return false; }
  $('show').hidden = true; return true;
};

function ico(name) {
  const sp = document.createElement('span'); sp.className = 'material-symbols-outlined'; sp.textContent = name; return sp;
}

const menus = {
  File: 'new open save seal unseal pdf',
  Edit: 'undo redo cut copy paste dup del pick apply replace smarttypo redact',
  View: 'zin zout fit grid gsnap sorter theme',
  Insert: 'text image qr barcode chart table rect circle tri star arrow bubble line date snum footer',
  Format: 'bold italic underline strike hl left center right justify bul numl upper lower space',
  Slide: 'slide title content dups dels sup sdown notes csz tlight tdark tblue',
  Arrange: 'front back mid rl rr fh fv shadow border round lock more',
  'Slide Show': 'start here auto trfade trpush trzoom'
};
Object.entries(menus).forEach(([name, ids]) => {
  const m = document.createElement('button'); m.textContent = name;
  m.onclick = () => {
    const p = $('pop'), r = m.getBoundingClientRect();
    if (!p.hidden && p.dataset.n === name) { p.hidden = true; return; }
    p.dataset.n = name;
    p.replaceChildren(...ids.split(' ').map(i => {
      const b = document.createElement('button'); b.append(ico(C[i][1]), C[i][0]);
      b.onclick = () => { p.hidden = true; C[i][2](); }; return b;
    }));
    p.hidden = false; p.style.top = (r.bottom + 2) + 'px';
    p.style.left = Math.max(4, Math.min(r.left, innerWidth - p.offsetWidth - 6)) + 'px';
    p.style.maxHeight = (innerHeight - r.bottom - 12) + 'px';
  };
  $('menu').appendChild(m);
});
addEventListener('pointerdown', e => { if (!e.target.closest('#pop,#menu')) $('pop').hidden = true; });

'new open save pdf undo redo copy paste text image table rect circle line slide sorter'.split(' ').forEach(i => {
  if (i === 'undo' || i === 'text' || i === 'slide') {
    const s = document.createElement('div'); s.className = 'sep'; $('std').appendChild(s);
  }
  const b = document.createElement('button'); b.append(ico(C[i][1])); b.title = C[i][0]; b.onclick = C[i][2]; $('std').appendChild(b);
});

document.querySelectorAll('[data-c]').forEach(b => { const id = b.dataset.c; if (C[id]) { b.onclick = C[id][2]; b.title = C[id][0]; } });


// Header sections: har section ka apna button
let openSec = null;
function showSection(k) {
  openSec = k;
  $('side').hidden = !k;
  $('side').style.setProperty('--pop-top', $('menu').getBoundingClientRect().bottom + 6 + 'px');
  $('side').dataset.title = $('menu').querySelector('[data-tab="' + k + '"]')?.textContent || '';
  $('menu').querySelectorAll('[data-tab]').forEach(b => { const on = b.dataset.tab === k; b.classList.toggle('on', on); b.setAttribute('aria-expanded', on); });
  $('side').querySelectorAll('[data-sec]').forEach(x => x.hidden = x.dataset.sec !== k);
  $('side').scrollTop = 0;
  canvas();
}
[['obj', 'Object'], ['img', 'Image'], ['lay', 'Layers'], ['ins', 'Extras'], ['docu', 'Document'], ['view', 'Guides'], ['hist', 'History']].forEach(([k, name]) => {
  const b = document.createElement('button'); b.textContent = name; b.dataset.tab = k; b.setAttribute('aria-expanded', 'false');
  b.onclick = () => { $('pop').hidden = true; showSection(openSec === k ? null : k); };
  $('menu').appendChild(b);
});
$('tools-x').onclick = () => showSection(null);

// Command Palette + Studio Dock wiring
function openCmd(open) {
  $('cmd-modal').classList.toggle('open', open);
  if (open) { $('cmd-filter').value = ''; renderCmd(''); $('cmd-filter').focus(); }
}
function renderCmd(q) {
  const entries = Object.entries(C).filter(([, [label]]) => label.toLowerCase().includes(q.toLowerCase()));
  $('cmd-list').replaceChildren(...entries.map(([id, [label, icon, fn]]) => {
    const b = document.createElement('button'); b.append(ico(icon), label);
    b.onclick = () => { openCmd(false); fn(); }; return b;
  }));
}
$('st-cmd').onclick = () => openCmd(true);
$('cmd-filter').oninput = e => renderCmd(e.target.value);
$('cmd-modal').onclick = e => { if (e.target === $('cmd-modal')) openCmd(false); };
$('st-snap').onclick = () => { guideSnap = !guideSnap; $('st-snap').textContent = 'Snap Guides: ' + (guideSnap ? 'ON' : 'OFF'); };
$('st-qr').onclick = C.qr[2]; $('st-bar').onclick = C.barcode[2]; $('st-chart').onclick = C.chart[2];
$('st-redact').onclick = C.redact[2]; $('st-seal').onclick = C.seal[2]; $('st-unseal').onclick = C.unseal[2];
$('st-merge').onclick = () => { const n = prompt('Merge {{name}} with:', 'Pushpam'); if (n) change(() => doc.pages.flat().forEach(o => { if (o.type === 'text') o.text = o.text.replaceAll('{{name}}', n); })); };
$('st-cite').onclick = () => { const c = prompt('Citation (APA/MLA/IEEE):'); if (c) change(() => { doc.studio = doc.studio || {}; doc.studio.citations = [...(doc.studio.citations || []), c]; }); };
$('st-wm').onclick = () => { const w = prompt('Watermark text:', doc.studio?.watermark || ''); if (w !== null) change(() => { doc.studio = { ...(doc.studio || {}), watermark: w }; }); };
$('st-base').onclick = () => change(() => { doc.studio = { ...(doc.studio || {}), baseline: !doc.studio?.baseline }; });
function setSim(v) {
  $('st-sim').value = v;
  document.documentElement.dataset.sim = v === 'none' ? '' : v;
  $('sim-badge').hidden = v === 'none';
  $('sim-badge').textContent = 'Colour preview ON: ' + $('st-sim').selectedOptions[0].text + '  ✕';
}
$('st-sim').onchange = () => setSim($('st-sim').value);
$('sim-badge').onclick = () => setSim('none');
setSim('none');
$('st-snap-save').onclick = () => {
  const snaps = JSON.parse(localStorage.getItem('os_snaps_v1') || '[]');
  snaps.push({ t: new Date().toLocaleTimeString(), d: JSON.stringify(doc) });
  localStorage.setItem('os_snaps_v1', JSON.stringify(snaps.slice(-6)));
  renderSnaps();
};
function renderSnaps() {
  let snaps = []; try { snaps = JSON.parse(localStorage.getItem('os_snaps_v1') || '[]'); } catch (e) {}
  $('st-snaps').replaceChildren(...snaps.slice().reverse().map(s => {
    const b = document.createElement('button'); b.textContent = 'Restore ' + s.t;
    b.onclick = () => change(() => { doc = fix(JSON.parse(s.d)); $('doc-title').value = doc.title; page = 0; sel = null; });
    return b;
  }));
}
renderSnaps();

[10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 44, 56, 72, 96, 120].forEach(n => $('size').add(new Option(n, n)));
$('size').value = 28;
G.forEach(n => $('font').add(new Option(n, n)));
$('font').onchange = () => {
  const v = $('font').value; nextFont = v; $('fbtn').textContent = v + ' ▾';
  if (cur()?.type === 'text') change(() => cur().font = v);
};
[[400, 'Regular'], [500, 'Medium'], [600, 'SemiBold'], [700, 'Bold'], [900, 'Black']].forEach(([w, n]) => {
  $('weight').add(new Option(n, w)); $('weight').add(new Option(n + ' Italic', w + 'i'));
});
$('weight').onchange = () => {
  const o = cur(), v = $('weight').value;
  if (o?.type === 'text') change(() => { o.weight = parseInt(v); o.italic = v.endsWith('i'); o.bold = o.weight >= 600; });
};
const ddLabel = () => { for (const [b, sel_] of [['sbtn', 'size'], ['wbtn', 'weight']]) { const x = $(sel_).selectedOptions[0]; if (x) $(b).textContent = x.text + ' ▾'; } };
for (const [btn, id] of [['sbtn', 'size'], ['wbtn', 'weight']]) $(btn).onclick = () => {
  const d = $('dd');
  if (!d.hidden && d.dataset.for === id) { d.hidden = true; return; }
  if (cur()?.type !== 'text') return alert('Select a text box first');
  d.dataset.for = id; $('pop').hidden = true; $('fd').close();
  d.replaceChildren(...[...$(id).options].map(op => {
    const b = document.createElement('button'); b.textContent = op.text;
    if (op.value === $(id).value) b.className = 'on';
    if (id === 'weight') { b.style.fontWeight = parseInt(op.value); b.style.fontStyle = op.value.endsWith('i') ? 'italic' : 'normal'; }
    b.onclick = () => { d.hidden = true; $(id).value = op.value; $(id).onchange(); ddLabel(); };
    return b;
  }));
  if (id === 'size') {
    const row = document.createElement('div'), n = document.createElement('input'), ok = document.createElement('button');
    row.style.cssText = 'display:flex;gap:6px;padding:4px 8px';
    n.type = 'number'; n.min = 1; n.max = 999; n.placeholder = '1-999'; n.value = cur().size || 24; n.style.width = '80px';
    ok.textContent = 'Set'; ok.className = 'primary'; ok.style.width = 'auto';
    ok.onclick = () => { const v = +n.value; if (v >= 1 && v <= 999) { d.hidden = true; setSize(v); } };
    row.append(n, ok); d.prepend(row);
  }
  d.hidden = false;
  const r = $(btn).getBoundingClientRect();
  d.style.top = r.bottom + 'px'; d.style.left = Math.max(4, Math.min(r.left, innerWidth - d.offsetWidth - 4)) + 'px';
  d.style.maxHeight = Math.max(200, Math.min(420, innerHeight - r.bottom - 8)) + 'px';
  d.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
};
addEventListener('pointerdown', e => { if (!e.target.closest('#dd,#sbtn,#wbtn')) $('dd').hidden = true; });
$('size').onchange = () => { if (cur()?.type === 'text') change(() => cur().size = +$('size').value); };

const stepSize = f => onText(o => {
  const old = o.size || 24;
  o.size = Math.round(Math.min(999, Math.max(1, old * f)));
  if (!o.border) o.w = Math.max(24, o.w * o.size / old);
});
$('fsdown').onclick = stepSize(1 / 1.15); $('fsup').onclick = stepSize(1.15);

let r = { x: 0, y: 0, w: 1, h: 1 }, cropTarget = null;
const cropShow = () => Object.assign($('cropbox').style, { left: r.x * 100 + '%', top: r.y * 100 + '%', width: r.w * 100 + '%', height: r.h * 100 + '%' });
$('cropbtn').onclick = () => {
  const o = cur(); if (o?.type !== 'image') return;
  cropTarget = o; r = { x: 0, y: 0, w: 1, h: 1 }; cropShow();
  $('cropimg').src = o.src; $('crop').showModal();
};
$('cropbox').onpointerdown = ev => {
  ev.preventDefault();
  const box_ = $('cropbox'), d = ev.target.dataset.d, a = { ...r }, b = $('cropwrap').getBoundingClientRect();
  const lim = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), MIN = 0.08;
  box_.setPointerCapture(ev.pointerId);
  box_.onpointermove = m => {
    const dx = (m.clientX - ev.clientX) / b.width, dy = (m.clientY - ev.clientY) / b.height;
    if (!d) { r.x = lim(a.x + dx, 0, 1 - a.w); r.y = lim(a.y + dy, 0, 1 - a.h); }
    else {
      if (d.includes('w')) { r.x = lim(a.x + dx, 0, a.x + a.w - MIN); r.w = a.x + a.w - r.x; }
      else r.w = lim(a.w + dx, MIN, 1 - a.x);
      if (d.includes('n')) { r.y = lim(a.y + dy, 0, a.y + a.h - MIN); r.h = a.y + a.h - r.y; }
      else r.h = lim(a.h + dy, MIN, 1 - a.y);
    }
    cropShow();
  };
  box_.onpointerup = box_.onpointercancel = () => box_.onpointermove = null;
};
const cropSrc = src => new Promise((ok, no) => {
  const m = new Image(); m.onerror = no;
  m.onload = () => {
    const c = document.createElement('canvas'), W = m.width, H = m.height;
    c.width = Math.max(1, Math.round(W * r.w)); c.height = Math.max(1, Math.round(H * r.h));
    c.getContext('2d').drawImage(m, W * r.x, H * r.y, W * r.w, H * r.h, 0, 0, c.width, c.height);
    ok({ url: c.toDataURL(src.slice(5, src.indexOf(';')), 0.9), W, H });
  };
  m.src = src;
});
$('cropx').onclick = () => $('crop').close();
$('cropok').onclick = async () => {
  const o = cropTarget; $('crop').close();
  if (!o || (r.w > 0.999 && r.h > 0.999)) return;
  try {
    const main = await cropSrc(o.src), orig = o.orig ? await cropSrc(o.orig) : null;
    change(() => {
      const k = Math.min(o.w / main.W, o.h / main.H);
      const rx = o.flipx ? 1 - r.x - r.w : r.x, ry = o.flipy ? 1 - r.y - r.h : r.y;
      o.x += (o.w - main.W * k) / 2 + rx * main.W * k;
      o.y += (o.h - main.H * k) / 2 + ry * main.H * k;
      o.w = main.W * k * r.w; o.h = main.H * k * r.h;
      o.src = main.url; if (orig) o.orig = orig.url;
    });
  } catch (e) { alert('Image crop nahi ho payi'); }
};

for (const k of ['x', 'y', 'w', 'h']) {
  $(k).onchange = () => { const o = cur(), v = +$(k).value; if (o) change(() => o[k] = (k === 'w' || k === 'h') ? Math.max(10, v) : v); };
}

$('area').onpointerdown = e => {
  if (e.target === $('area') || e.target.classList.contains('page')) {
    if (sel !== null) { document.activeElement?.blur(); sel = null; render(); }
  }
};

