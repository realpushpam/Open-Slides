// Formatting sirf selected (neeli) text ya selected box par lagti hai
const Rich = (() => {
  let saved = null;
  const PROPS = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'color', 'backgroundColor', 'textDecorationLine'];
  const liveBody = () => $('wrap').querySelector('.body');
  const picked = () => saved && saved.page === page && saved.b > saved.a ? saved : null;
  const boxObj = () => { const o = cur(); return o?.type === 'text' && !o.body ? o : null; };

  function toast(text) {
    $('toast')?.remove();
    const t = document.createElement('div'); t.id = 'toast'; t.textContent = text;
    t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#222;color:#fff;padding:10px 16px;border-radius:20px;z-index:200;font-size:13px;white-space:nowrap';
    document.body.append(t); setTimeout(() => t.remove(), 1800);
  }
  const ready = () => { if (boxObj() || picked()) return true; toast('Pehle text select karein'); return false; };

  // body -> lines -> runs
  function read(body) {
    const lines = []; let line = null;
    const start = src => { line = { src, runs: [] }; lines.push(line); return line; };
    const walk = (node, style, src) => node.childNodes.forEach(n => {
      if (n.nodeType === 3) { if (n.data) (line || start(src)).runs.push({ text: n.data, style }); return; }
      if (n.nodeName === 'BR') { if (!line) start(src); line = null; return; }
      if (n.nodeName === 'DIV' || n.nodeName === 'P') { line = null; const before = lines.length; walk(n, style, n); if (lines.length === before) start(n); line = null; return; }
      const s = { ...style };
      PROPS.forEach(p => { if (n.style[p]) s[p] = n.style[p]; });
      if (n.style.textDecoration && !n.style.textDecorationLine) s.textDecorationLine = n.style.textDecoration;
      if (/^(B|STRONG)$/.test(n.nodeName)) s.fontWeight = '700';
      if (/^(I|EM)$/.test(n.nodeName)) s.fontStyle = 'italic';
      const deco = { U: 'underline', S: 'line-through', STRIKE: 'line-through' }[n.nodeName];
      if (deco) s.textDecorationLine = [...new Set([...(s.textDecorationLine || '').split(' '), deco])].join(' ').trim();
      if (n.color) s.color = n.color;
      if (n.face) s.fontFamily = n.face;
      walk(n, s, src);
    });
    walk(body, {}, null);
    let at = 0;
    lines.forEach(l => { l.from = at; at += l.runs.reduce((a, r) => a + r.text.length, 0); l.to = at; });
    return lines;
  }
  const touches = (l, s) => l.from === l.to ? l.from > s.a && l.from < s.b : l.from < s.b && l.to > s.a;

  function write(o, lines) {
    const out = document.createElement('div');
    lines.forEach(l => {
      const d = document.createElement('div');
      d.style.cssText = l.css ?? l.src?.style.cssText ?? '';
      if (l.src?.dataset.ps) d.dataset.ps = l.src.dataset.ps;
      l.runs.forEach(r => {
        if (!r.text) return;
        if (!Object.values(r.style).some(Boolean)) return d.append(r.text);
        const span = document.createElement('span'); span.textContent = r.text; Object.assign(span.style, r.style); d.append(span);
      });
      if (!d.textContent) d.append(document.createElement('br'));
      out.append(d);
    });
    o.html = out.innerHTML;
    o.text = o.sync = [...out.children].map(d => d.textContent).join('\n');
  }

  const bodyData = () => {
    const o = doc.pages[page].find(x => x.body), el = o && draw(page, 1, false).querySelector('.body');
    return el && { o, lines: read(el) };
  };
  const typing = () => { if (document.activeElement?.isContentEditable) document.activeElement.blur(); };
  // value of a property as the selected run currently shows it
  const eff = (o, l, r, prop) => r.style[prop] || l.src?.style[prop] || ({ fontSize: (o.size || 24) + 'px', fontWeight: o.weight || (o.bold ? 700 : 400), fontStyle: o.italic ? 'italic' : 'normal', fontFamily: o.font, color: o.color }[prop] || '');
  const selected = d => d.lines.flatMap(l => {
    let at = l.from, s = picked();
    return l.runs.filter(r => { const a = at; at += r.text.length; return a < s.b && at > s.a; }).map(r => [l, r]);
  });

  function inline(fn) {
    typing();
    const s = picked(), d = bodyData(); if (!s || !d) return;
    d.lines.forEach(l => {
      let at = l.from;
      l.runs = l.runs.flatMap(r => {
        const from = at, to = at += r.text.length;
        const cuts = [from, ...[s.a, s.b].filter(c => c > from && c < to), to];
        return cuts.slice(1).map((end, i) => {
          const part = { text: r.text.slice(cuts[i] - from, end - from), style: { ...r.style } };
          if (cuts[i] >= s.a && end <= s.b) fn(part, l, d.o);
          return part;
        });
      });
    });
    change(() => write(d.o, d.lines));
  }
  function blocks(fn) {
    typing();
    const s = picked(), d = bodyData(); if (!s || !d) return;
    d.lines.filter(l => touches(l, s)).forEach((l, i) => {
      const t = document.createElement('div'); t.style.cssText = l.src?.style.cssText || '';
      fn(l, t.style, i); l.css = t.style.cssText;
    });
    change(() => write(d.o, d.lines));
  }

  function lineRange() {
    typing();
    const s = picked(), d = s && bodyData(); if (!d) return null;
    const hit = d.lines.map((l, i) => touches(l, s) ? i : -1).filter(i => i >= 0);
    return hit.length ? { page, from: hit[0], to: hit[hit.length - 1] } : null;
  }

  // blue highlight that stays while menus are open
  function highlight() {
    $('wrap').querySelectorAll('.pick-hl').forEach(x => x.remove());
    const s = picked(), el = liveBody(); if (!s || !el || el.isContentEditable) return;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), base = $('wrap').getBoundingClientRect();
    let at = 0;
    while (w.nextNode()) {
      const n = w.currentNode, a = Math.max(0, s.a - at), b = Math.min(n.length, s.b - at); at += n.length;
      if (b <= a) continue;
      const r = document.createRange(); r.setStart(n, a); r.setEnd(n, b);
      for (const q of r.getClientRects()) {
        const m = document.createElement('div'); m.className = 'pick-hl';
        Object.assign(m.style, { left: q.left - base.left + 'px', top: q.top - base.top + 'px', width: q.width + 'px', height: q.height + 'px' });
        $('wrap').append(m);
      }
    }
    const d = bodyData(), first = d && selected(d)[0]; if (!first) return;
    const [l, r] = first, fam = String(eff(d.o, l, r, 'fontFamily')).split(',')[0].replace(/["']/g, '');
    const v = (parseInt(eff(d.o, l, r, 'fontWeight')) || 400) + (eff(d.o, l, r, 'fontStyle') === 'italic' ? 'i' : '');
    $('fbtn').textContent = fam + ' ▾'; $('font').value = fam;
    $('sbtn').textContent = parseInt(eff(d.o, l, r, 'fontSize')) + ' ▾'; $('size').value = parseInt(eff(d.o, l, r, 'fontSize'));
    $('wbtn').textContent = (variantsOf(fam).find(x => x[0] === v)?.[1] || 'Regular') + ' ▾';
  }
  const baseCanvas = canvas;
  canvas = () => { baseCanvas(); highlight(); };

  document.addEventListener('selectionchange', () => {
    const el = document.querySelector('#wrap .body[contenteditable]'), s = getSelection();
    if (!el || !s.rangeCount || !el.contains(s.anchorNode) || !el.contains(s.focusNode)) return;
    const r = s.getRangeAt(0), off = (n, i) => { const x = document.createRange(); x.selectNodeContents(el); x.setEnd(n, i); return x.toString().length; };
    saved = r.collapsed ? null : { page, a: off(r.startContainer, r.startOffset), b: off(r.endContainer, r.endOffset) };
  });
  $('area').addEventListener('pointerdown', () => { if (!liveBody()?.isContentEditable) { saved = null; highlight(); } }, true);

  // box (blue outline) -> poore box par; warna sirf selected text par
  const route = (onBox, onText) => { if (!ready()) return; const o = boxObj(); if (o) change(() => onBox(o)); else onText(); };
  const styleAll = (key, val, prop, css) => route(o => o[key] = val, () => inline(r => r.style[prop] = css));

  $('font').onchange = () => { const v = $('font').value; styleAll('font', v, 'fontFamily', family(v)); };
  $('weight').onchange = () => {
    const v = $('weight').value, w = parseInt(v), it = v.endsWith('i');
    route(o => Object.assign(o, { weight: w, italic: it, bold: w >= 600 }), () => inline(r => Object.assign(r.style, { fontWeight: String(w), fontStyle: it ? 'italic' : 'normal' })));
  };
  setSize = v => styleAll('size', v, 'fontSize', v + 'px');
  $('size').onchange = () => setSize(+$('size').value);
  const clampSize = v => Math.round(Math.min(999, Math.max(1, v)));
  const step = f => () => route(o => o.size = clampSize((o.size || 24) * f), () => inline((r, l, o) => r.style.fontSize = clampSize(parseFloat(eff(o, l, r, 'fontSize')) * f) + 'px'));
  $('fsdown').onclick = step(1 / 1.15); $('fsup').onclick = step(1.15);

  const allHave = test => { const d = bodyData(); return d && selected(d).every(([l, r]) => test(d.o, l, r)); };
  C.bold[2] = () => route(o => { o.bold = !o.bold; delete o.weight; }, () => {
    const on = allHave((o, l, r) => parseInt(eff(o, l, r, 'fontWeight')) >= 600);
    inline(r => r.style.fontWeight = on ? '400' : '700');
  });
  C.italic[2] = () => route(o => o.italic = !o.italic, () => {
    const on = allHave((o, l, r) => eff(o, l, r, 'fontStyle') === 'italic');
    inline(r => r.style.fontStyle = on ? 'normal' : 'italic');
  });
  for (const [id, css] of [['underline', 'underline'], ['strike', 'line-through']]) C[id][2] = () => route(o => o[id] = !o[id], () => {
    const on = allHave((o, l, r) => (r.style.textDecorationLine || '').includes(css));
    inline(r => {
      const set = new Set((r.style.textDecorationLine || '').split(' ').filter(Boolean));
      on ? set.delete(css) : set.add(css); r.style.textDecorationLine = [...set].join(' ');
    });
  });
  for (const a of ['left', 'center', 'right', 'justify']) C[a][2] = () => route(o => o.align = a, () => blocks((l, css) => css.textAlign = a));
  const oldSpace = C.space[2], nextLh = v => v === '1.6' ? '2' : v === '2' ? '1.15' : '1.6';
  C.space[2] = () => route(() => oldSpace(), () => blocks((l, css) => css.lineHeight = nextLh(css.lineHeight)));
  for (const id of ['bul', 'numl', 'upper', 'lower']) {
    const old = C[id][2];
    C[id][2] = () => route(() => old(), () => blocks((l, css, i) => {
      if (id === 'upper' || id === 'lower') return l.runs.forEach(r => r.text = id === 'upper' ? r.text.toUpperCase() : r.text.toLowerCase());
      const first = l.runs[0]; if (!first) return;
      const re = /^(• |\d+\. )/, mark = id === 'bul' ? '• ' : i + 1 + '. ', had = first.text.startsWith(mark);
      first.text = (had ? '' : mark) + first.text.replace(re, '');
      saved = null; // text ki lambai badli, dobara select karein
    }));
  }
  const colour = c => route(o => o.color = c, () => inline(r => r.style.color = c));
  $('cbtn').onclick = () => {
    const o = cur();
    if (o && o.type !== 'text' && o.type !== 'image') return pick(o.color, c => change(() => o.color = c));
    if (ready()) pick(boxObj()?.color || '#1f1f1f', colour);
  };
  C.hl[2] = () => {
    if (!ready()) return;
    const p = $('pop');
    p.replaceChildren(...[['Yellow', '#fff59d'], ['Green', '#b9f6ca'], ['Blue', '#b3e5fc'], ['Pink', '#f8bbd0'], ['Orange', '#ffcc80'], ['None', 'transparent']].map(([n, c]) => {
      const b = document.createElement('button'); b.textContent = n; b.style.borderLeft = '18px solid ' + c;
      b.onclick = () => { p.hidden = true; route(o => o.hl = c === 'transparent' ? '' : c, () => inline(r => r.style.backgroundColor = c)); };
      return b;
    }));
    p.dataset.n = 'hl'; p.hidden = false; p.style.top = '90px'; p.style.left = '8px'; p.style.maxHeight = '70vh';
  };

  // header/footer variant list follows its font
  const hfVariants = () => { const v = $('hfw').value; $('hfw').replaceChildren(...variantsOf($('hfnt').value).map(([x, n]) => new Option(n, x))); $('hfw').value = v; if ($('hfw').selectedIndex < 0) $('hfw').value = '400'; };
  $('hfnt').onchange = hfVariants;
  const baseHF = openHF;
  openHF = () => { baseHF(); hfVariants(); $('hfw').value = doc.hfWeight || '400'; };

  return { lineRange, ready, picked, boxObj };
})();
const canStyle = () => Rich.ready();
function fillVariants() {
  const fam = $('fbtn').textContent.replace(' ▾', ''), now = $('wbtn').textContent.replace(' ▾', '');
  const list = variantsOf(fam);
  $('weight').replaceChildren(...list.map(([v, n]) => new Option(n, v)));
  $('weight').value = list.find(x => x[1] === now)?.[0] || list[0][0];
}
