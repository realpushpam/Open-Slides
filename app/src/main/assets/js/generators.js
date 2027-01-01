// Offline QR V1 + Reed-Solomon
const GF_EXP = new Uint8Array(512), GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) { GF_EXP[i] = x; GF_LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();
function rsParity(data, ecLen) {
  let gen = [1];
  for (let i = 0; i < ecLen; i++) {
    const next = new Array(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j++) { next[j] ^= gen[j]; next[j + 1] ^= GF_EXP[(GF_LOG[gen[j]] + i) % 255]; }
    gen = next;
  }
  const msg = [...data, ...new Array(ecLen).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const c = msg[i]; if (!c) continue;
    for (let j = 0; j < gen.length; j++) msg[i + j] ^= GF_EXP[(GF_LOG[c] + GF_LOG[gen[j]]) % 255];
  }
  return msg.slice(data.length);
}
function makeQrV1(text) {
  const bytes = [...new TextEncoder().encode(text || ' ')].slice(0, 17);
  const bits = [0, 1, 0, 0, ...bytes.length.toString(2).padStart(8, '0').split('').map(Number)];
  bytes.forEach(b => bits.push(...b.toString(2).padStart(8, '0').split('').map(Number)));
  while (bits.length < 152 && bits.length % 8) bits.push(0);
  const pad = [0xec, 0x11]; let pi = 0;
  while (bits.length < 152) bits.push(...pad[pi++ % 2].toString(2).split('').map(Number));
  const cw = Array.from({ length: 19 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));
  const codewords = [...cw, ...rsParity(cw, 7)];
  const n = 21, grid = Array.from({ length: n }, () => Array(n).fill(null)), res = Array.from({ length: n }, () => Array(n).fill(false));
  const finder = (r0, c0) => {
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
      const rr = r0 + r, cc = c0 + c;
      if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
      grid[rr][cc] = r >= 0 && c >= 0 && r <= 6 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
      res[rr][cc] = true;
    }
  };
  finder(0, 0); finder(0, n - 7); finder(n - 7, 0);
  for (let i = 8; i < n - 8; i++) { grid[6][i] = res[6][i] = i % 2 === 0; grid[i][6] = res[i][6] = i % 2 === 0; }
  grid[n - 8][8] = res[n - 8][8] = true;
  let bi = 0, up = true;
  for (let c = n - 1; c > 0; c -= 2) {
    if (c === 6) c--;
    for (let k = 0; k < n; k++) {
      const r = up ? n - 1 - k : k;
      for (const cc of [c, c - 1]) {
        if (res[r][cc]) continue;
        const bit = (((codewords[bi >> 3] ?? 0) >> (7 - (bi & 7))) & 1) === 1;
        bi++;
        grid[r][cc] = ((r + cc) % 2 === 0) ? !bit : bit;
      }
    }
    up = !up;
  }
  return grid.map(row => row.map(Boolean));
}

function renderQrDataUrl(text, color = '#000') {
  const m = makeQrV1(text), cell = 10, n = m.length;
  const c = document.createElement('canvas'); c.width = c.height = n * cell;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = color;
  m.forEach((row, r) => row.forEach((on, col) => { if (on) g.fillRect(col * cell, r * cell, cell, cell); }));
  return c.toDataURL('image/png');
}
function renderBarcodeDataUrl(text, color = '#000') {
  const c = document.createElement('canvas'); c.width = 320; c.height = 120;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = color;
  let x = 16;
  String(text || '000').split('').forEach(ch => { const w = (ch.charCodeAt(0) % 3) + 2; g.fillRect(x, 14, w, 86); x += w + 3; });
  return c.toDataURL('image/png');
}
function renderChartDataUrl(values = [35, 70, 52, 90], color = '#0b57d0') {
  const c = document.createElement('canvas'); c.width = 360; c.height = 220;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  const max = Math.max(...values, 1), bw = (c.width - 36) / values.length;
  values.forEach((v, i) => { const bh = (v / max) * (c.height - 44); g.fillStyle = color; g.fillRect(18 + i * bw + 6, c.height - 16 - bh, Math.max(8, bw - 12), bh); });
  return c.toDataURL('image/png');
}

