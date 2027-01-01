(() => {
  // Thumbnails sidebar ki width ke hisaab se fit
  const oldThumbs = thumbs;
  thumbs = () => {
    oldThumbs();
    $('list').querySelectorAll('.th').forEach(t => {
      const holder = t.children[1], cs = getComputedStyle(t);
      const w = t.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (w <= 0) return;
      const k = w / doc.w;
      holder.style.width = w + 'px';
      holder.style.height = doc.h * k + 'px';
      holder.firstElementChild.style.transform = `scale(${k})`;
    });
  };

  // Starred fonts
  const FAV = 'os_fav_fonts';
  let favs = [];
  try { favs = JSON.parse(localStorage.getItem(FAV)) || []; } catch (e) {}

  fonts = () => {
    const now = $('font').value, scroll = $('fl').scrollTop;
    const all = [...new Set([...mine, ...G])];
    const top = all.filter(n => favs.includes(n)).sort((a, b) => a.localeCompare(b));
    const rest = all.filter(n => !favs.includes(n));

    const row = n => {
      const r = document.createElement('div'); r.className = 'fr';
      const b = document.createElement('button');
      b.textContent = n; b.style.fontFamily = family(n);
      if (n === now) b.className = 'on';
      b.onclick = () => { $('fd').close(); $('font').value = n; $('font').onchange(); };

      const s = document.createElement('button'), on = favs.includes(n);
      s.className = 'star'; s.textContent = on ? '★' : '☆';
      s.setAttribute('aria-pressed', on);
      s.setAttribute('aria-label', (on ? 'Unstar ' : 'Star ') + n);
      s.onclick = () => {
        favs = on ? favs.filter(f => f !== n) : [...favs, n];
        try { localStorage.setItem(FAV, JSON.stringify(favs)); } catch (e) {}
        fonts();
      };
      r.append(b, s);
      return r;
    };

    const items = top.map(row);
    if (top.length) items.push(document.createElement('hr'));
    $('fl').replaceChildren(...items, ...rest.map(row));
    $('fl').scrollTop = scroll;
  };

  render();
})();
