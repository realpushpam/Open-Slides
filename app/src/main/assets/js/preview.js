(() => {
  mode = 'dark'; pref('os_mode', 'dark'); applyTheme();

  function preview() {
    const v = document.createElement('div'); v.id = 'pv';
    const k = Math.min(innerWidth / doc.w, innerHeight / doc.h) * .94;
    doc.pages.forEach((_, i) => { const d = document.createElement('div'); d.append(box(i, k, false)); v.append(d); });
    const x = document.createElement('button'); x.id = 'pv-x'; x.textContent = 'Close';
    x.onclick = () => { v.remove(); x.remove(); };
    document.body.append(v, x);
  }

  function themeOnly() {
    const p = $('pop');
    p.replaceChildren(...[['#0b57d0','Blue'],['#7b3fe4','Purple'],['#0f7b4f','Green'],['#c2410c','Orange']].map(([v, l]) => {
      const b = document.createElement('button'); b.append(ico('palette'), l + (acc === v ? ' ✓' : ''));
      b.onclick = () => { pref('os_acc', acc = v); applyTheme(); p.hidden = true; }; return b;
    }));
    p.dataset.n = 'theme'; p.hidden = false; p.style.top = '52px'; p.style.left = '8px';
  }
  C.theme = ['App Theme', 'palette', themeOnly];
  const old = document.querySelector('button[title="App Theme"]'); if (old) old.remove();

  C.preview = ['Preview (swipe)', 'menu_book', preview];
  C.csize = ['Custom font size', 'format_size', () => $('sbtn').click()];
  const base = renderCmd;
  renderCmd = q => {
    base(q);
    if (!q) return;
    [...$('font').options].filter(f => f.text.toLowerCase().includes(q.toLowerCase())).forEach(f => {
      const b = document.createElement('button'); b.append(ico('font_download'), 'Font: ' + f.text);
      b.onclick = () => { openCmd(false); $('font').value = f.value; $('font').dispatchEvent(new Event('change')); };
      $('cmd-list').append(b);
    });
  };

  const s = $('present-top'); s.title = 'Search'; s.replaceChildren(ico('search'));
  s.onclick = () => openCmd(true);
})();
