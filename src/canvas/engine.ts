export interface GuideLine { axis: 'x' | 'y'; pos: number; gapFrom?: number; gapTo?: number }

export function snapBox(
  box: { x: number; y: number; w: number; h: number },
  peers: Array<{ x: number; y: number; w: number; h: number }>,
  gridStep = 0,
  tol = 6
) {
  const guides: GuideLine[] = [];
  let { x, y, w, h } = box;
  if (gridStep > 0) {
    x = Math.round(x / gridStep) * gridStep;
    y = Math.round(y / gridStep) * gridStep;
  }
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
