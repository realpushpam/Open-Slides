const GF_EXP = new Uint8Array(512), GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) { GF_EXP[i] = x; GF_LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function rsParity(data: number[], ecLen: number): number[] {
  let gen = [1];
  for (let i = 0; i < ecLen; i++) {
    const next = new Array(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j];
      next[j + 1] ^= GF_EXP[(GF_LOG[gen[j]] + i) % 255];
    }
    gen = next;
  }
  const msg = [...data, ...new Array(ecLen).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const coef = msg[i];
    if (!coef) continue;
    for (let j = 0; j < gen.length; j++) msg[i + j] ^= GF_EXP[(GF_LOG[coef] + GF_LOG[gen[j]]) % 255];
  }
  return msg.slice(data.length);
}

export function makeQrV1(text: string): boolean[][] {
  const bytes = [...new TextEncoder().encode(text)].slice(0, 17);
  const bits = [0, 1, 0, 0, ...bytes.length.toString(2).padStart(8, '0').split('').map(Number)];
  bytes.forEach(b => bits.push(...b.toString(2).padStart(8, '0').split('').map(Number)));
  while (bits.length < 152 && bits.length % 8) bits.push(0);
  const pad = [0xec, 0x11]; let pi = 0;
  while (bits.length < 152) bits.push(...pad[pi++ % 2].toString(2).split('').map(Number));
  const cw = Array.from({ length: 19 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8).join(''), 2));
  const codewords = [...cw, ...rsParity(cw, 7)];
  const n = 21;
  const grid = Array.from({ length: n }, () => Array<boolean | null>(n).fill(null));
  const res = Array.from({ length: n }, () => Array(n).fill(false));
  const finder = (r0: number, c0: number) => {
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
      const rr = r0 + r, cc = c0 + c;
      if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
      const dark = r >= 0 && c >= 0 && r <= 6 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
      grid[rr][cc] = dark; res[rr][cc] = true;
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
        const word = codewords[bi >> 3] ?? 0;
        const bit = ((word >> (7 - (bi & 7))) & 1) === 1;
        bi++;
        grid[r][cc] = ((r + cc) % 2 === 0) ? !bit : bit;
      }
    }
    up = !up;
  }
  return grid.map(row => row.map(Boolean));
}
