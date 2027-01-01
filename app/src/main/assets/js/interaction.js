function drag(ev, i, el) {
  if (isEditing && sel === i) return;
  ev.stopPropagation();
  const resize = ev.target.classList.contains('h');
  if (sel !== i) { sel = i; render(); return; }
  const o = cur(); if (!o || o.lock || o.lockPos) return;

  const s = { ...o }, sx = ev.clientX, sy = ev.clientY; let moved = false;
  const scaleText = resize && o.type === 'text' && !o.border, bw = el.offsetWidth, bh = el.offsetHeight;
  el.setPointerCapture(ev.pointerId);
  cancelDrag = () => { el.onpointermove = el.onpointerup = el.onpointercancel = null; activeGuides = []; if (moved) { Object.assign(o, s); past.pop(); } cancelDrag = null; };
  el.onpointermove = m => {
    const dx = (m.clientX - sx) / scale, dy = (m.clientY - sy) / scale;
    if (!moved) { if (Math.hypot(dx, dy) < 3) return; snap(); moved = true; }
    if (scaleText) {
      const base = s.size || 24, f = (bw + bh + dx + dy) / (bw + bh);
      o.size = Math.round(Math.min(999, Math.max(1, base * f)));
      o.w = Math.max(24, s.w * o.size / base);
      el.style.fontSize = o.size + 'px';
      if (o.align && o.align !== 'left') el.style.width = o.w + 'px';
      return;
    }
    if (resize) { o.w = Math.max(24, s.w + dx); o.h = Math.max(18, s.h + dy); }
    else { o.x = Math.min(doc.w - 20, Math.max(20 - o.w, s.x + dx)); o.y = Math.min(doc.h - 20, Math.max(20 - o.h, s.y + dy)); }
    if (snapOn) for (const k of resize ? ['w', 'h'] : ['x', 'y']) o[k] = Math.round(o[k] / 20) * 20;
    if (guideSnap && !resize) {
      const peers = objs().filter((_, idx) => idx !== i);
      const sn = snapBox(o, peers);
      o.x = sn.x; o.y = sn.y; activeGuides = sn.guides; drawGuides();
    }
    Object.assign(el.style, { left: o.x + 'px', top: o.y + 'px', width: o.w + 'px', height: o.h + 'px' });
  };
  const end = () => { cancelDrag = null; el.onpointermove = el.onpointerup = el.onpointercancel = null; activeGuides = []; drawGuides(); if (moved) { store(); render(); } };
  el.onpointerup = el.onpointercancel = end;
}

function editLive(el, o) {
  if (!el || !o || o.type !== 'text') return;
  isEditing = true; let typed = false;
  el.querySelector('.h')?.remove(); el.querySelector('.move-tag')?.remove();
  el.contentEditable = 'plaintext-only';
  el.onpointerdown = ev => ev.stopPropagation();
  el.onpointermove = el.onpointerup = el.onpointercancel = null;
  el.oninput = () => { if (!typed) { snap(); typed = true; } o.text = el.innerText; store(); };
  el.onblur = () => { isEditing = false; el.removeAttribute('contenteditable'); render(); };
  el.focus();
  const r = document.createRange(); r.selectNodeContents(el);
  if (o.text !== 'Type here') r.collapse(false);
  const g = getSelection(); g.removeAllRanges(); g.addRange(r);
}

$('btn-edit-text').onclick = () => {
  const el = $('wrap').querySelector(`.o[data-idx="${sel}"]`);
  if (el && cur()) editLive(el, cur());
};

const go = p => { page = p; sel = null; render(); };
const mk = o => ({ x: doc.w * 0.12, y: doc.h * 0.2, w: 220, h: 130, color: '#0b57d0', ...o });
const add = o => change(() => { objs().push(mk(o)); sel = objs().length - 1; });
const txt = o => mk({ font: nextFont, type: 'text', text: 'Type here', size: 28, color: '#1f1f1f', w: 320, h: 70, ...o });
const PX = { px: 1, mm: 96 / 25.4, cm: 96 / 2.54, in: 96 };
