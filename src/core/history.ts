export interface Patch { path: string[]; prev: unknown; next: unknown; ts: number; group?: string }

export class HistoryStack {
  private past: Patch[][] = [];
  private future: Patch[][] = [];
  constructor(private readonly max = 100, private readonly coalesceMs = 600) {}

  record(patches: Patch[]) {
    if (!patches.length) return;
    const top = this.past[this.past.length - 1];
    const head = patches[0], prevHead = top?.[0];
    if (top && prevHead && head.group && head.group === prevHead.group && head.ts - prevHead.ts <= this.coalesceMs) {
      top.push(...patches);
    } else {
      this.past.push(patches);
      if (this.past.length > this.max) this.past.shift();
    }
    this.future = [];
  }

  undo(apply: (p: Patch, dir: 'prev' | 'next') => void) {
    const batch = this.past.pop(); if (!batch) return;
    for (let i = batch.length - 1; i >= 0; i--) apply(batch[i], 'prev');
    this.future.push(batch);
  }

  redo(apply: (p: Patch, dir: 'prev' | 'next') => void) {
    const batch = this.future.pop(); if (!batch) return;
    for (const p of batch) apply(p, 'next');
    this.past.push(batch);
  }
}
