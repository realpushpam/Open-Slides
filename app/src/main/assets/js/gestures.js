// Haath se zoom (2 ungli) aur pan (1 ungli, khali jagah par)
const fingers = new Map();
let pinch = null, pan = null;
const mid = () => { const [a, b] = [...fingers.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; };
$('area').addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  if (e.isPrimary) { fingers.clear(); pinch = pan = null; }
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (fingers.size === 1) { if (!e.target.closest('.o')) pan = { x: e.clientX, y: e.clientY }; return; }
  e.stopPropagation(); e.preventDefault(); pan = null;
  if (fingers.size > 2 || pinch) return;
  cancelDrag?.();
  if (isEditing) document.activeElement.blur();
  canvas();
  const m = mid(), r = $('wrap').getBoundingClientRect();
  pinch = { d: m.d, zoom, fit: scale / zoom, px: (m.x - r.left) / scale, py: (m.y - r.top) / scale };
}, true);
addEventListener('pointermove', e => {
  if (!fingers.has(e.pointerId)) return;
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  const a = $('area');
  if (pinch && fingers.size > 1) {
    const m = mid(), w = $('wrap'), b = w.firstElementChild;
    zoom = Math.min(5, Math.max(0.4, pinch.zoom * m.d / pinch.d));
    scale = pinch.fit * zoom;
    for (const x of [w, b]) { x.style.width = doc.w * scale + 'px'; x.style.height = doc.h * scale + 'px'; }
    b.firstElementChild.style.transform = `scale(${scale})`;
    const r = w.getBoundingClientRect();
    a.scrollLeft += r.left + pinch.px * scale - m.x;
    a.scrollTop += r.top + pinch.py * scale - m.y;
  } else if (pan) {
    a.scrollLeft -= e.clientX - pan.x; a.scrollTop -= e.clientY - pan.y;
    pan = { x: e.clientX, y: e.clientY };
  }
}, true);
const lift = e => {
  if (!fingers.delete(e.pointerId)) return;
  pan = null;
  if (pinch && fingers.size < 2) { pinch = null; const a = $('area'), x = a.scrollLeft, y = a.scrollTop; canvas(); a.scrollLeft = x; a.scrollTop = y; }
};
addEventListener('pointerup', lift, true);
addEventListener('pointercancel', lift, true);

$('img').onchange = () => {
  const f = $('img').files[0]; $('img').value = ''; if (!f) return;
  const url = URL.createObjectURL(f), m = new Image();
  m.onload = () => {
    const k = Math.min(1, 1200 / Math.max(m.width, m.height)), c = document.createElement('canvas');
    c.width = Math.max(1, m.width * k); c.height = Math.max(1, m.height * k);
    c.getContext('2d').drawImage(m, 0, 0, c.width, c.height);
    const w = Math.min(360, 280 * c.width / c.height);
    add({ type: 'image', src: c.toDataURL(/png|webp|gif|svg/.test(f.type) ? 'image/png' : 'image/jpeg', 0.85), color: '', w, h: w * c.height / c.width });
    URL.revokeObjectURL(url);
  };
  m.src = url;
};

$('file').onchange = async () => {
  const f = $('file').files[0]; $('file').value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text()); if (!valid(d)) throw 0;
    change(() => { doc = fix(d); $('doc-title').value = doc.title; page = 0; sel = null; });
  } catch (e) { alert('Invalid presentation file'); }
};

onkeydown = e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmd(!$('cmd-modal').classList.contains('open')); return; }
  if ($('cmd-modal').classList.contains('open')) { if (e.key === 'Escape') openCmd(false); return; }
  if ($('fd').open) return;
  if (!$('show').hidden) { if (e.key === 'Escape') $('show').hidden = true; else next(e.key === 'ArrowLeft' ? -1 : 1); return; }
  if (e.target.isContentEditable) { if (e.key === 'Escape') e.target.blur(); return; }
  if (e.target.matches('input,select,textarea')) return;
  const k = e.key.toLowerCase();
  const cmd = (e.ctrlKey || e.metaKey)
    ? { z: 'undo', y: 'redo', c: 'copy', v: 'paste', x: 'cut', s: 'save', b: 'bold', i: 'italic', u: 'underline', m: 'slide' }[k]
    : { delete: 'del', backspace: 'del', f5: 'start' }[k];
  if (cmd && C[cmd]) { e.preventDefault(); C[cmd][2](); return; }
  const m = { arrowleft: ['x', -1], arrowright: ['x', 1], arrowup: ['y', -1], arrowdown: ['y', 1] }[k], o = cur();
  if (m && o && !o.lock && !o.lockPos) { e.preventDefault(); change(() => o[m[0]] += m[1] * (e.shiftKey ? 20 : 2)); }
};

onresize = () => { if (!isEditing) render(); };

