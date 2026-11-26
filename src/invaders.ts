import { W } from './constants';
import { CRAB, OCTOPUS, SQUID, Sprite } from './sprites';

export const COLS = 11;
export const ROWS = 5;

export interface Invader {
  /** 0 is the bottom row. */
  row: number;
  col: number;
  x: number;
  y: number;
  alive: boolean;
  frame: number;
}

interface Kind {
  frames: Sprite[];
  offset: number;
  points: number;
}

const KINDS: Kind[] = [
  { frames: OCTOPUS, offset: 2, points: 10 },
  { frames: CRAB, offset: 3, points: 20 },
  { frames: SQUID, offset: 4, points: 30 },
];

/** Starting y of the top row for each wave; later waves start lower, as in the arcade. */
const WAVE_TOP = [64, 80, 88, 88, 88, 96, 96, 96];

const EDGE = 10;

export function kindOf(inv: Invader): Kind {
  return KINDS[inv.row < 2 ? 0 : inv.row < 4 ? 1 : 2];
}

export function bounds(inv: Invader): { x: number; y: number; w: number; h: number } {
  const k = kindOf(inv);
  return { x: inv.x + k.offset, y: inv.y, w: k.frames[0].w, h: 8 };
}

/**
 * The 5x11 rack. Like the arcade, invaders move one at a time, which gives the rippling march.
 * The arcade moves one invader per frame, so the rack's pace is proportional to 1/alive; here the
 * pace only gains half of that increase over its starting value.
 */
export class Formation {
  invaders: Invader[] = [];
  alive = 0;
  dx = 2;
  dy = 0;
  private cursor = 0;
  private budget = 0;
  private lastStepWide = false;

  reset(wave: number): void {
    const top = WAVE_TOP[Math.min(wave - 1, WAVE_TOP.length - 1)];
    this.invaders = [];
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        this.invaders.push({ row, col, x: 24 + col * 16, y: top + (ROWS - 1 - row) * 16, alive: true, frame: 0 });
      }
    }
    this.alive = this.invaders.length;
    this.dx = 2;
    this.dy = 0;
    this.cursor = 0;
    this.budget = 0;
  }

  kill(inv: Invader): void {
    inv.alive = false;
    this.alive--;
  }

  /** Moves this frame's share of invaders and returns the ones that moved. */
  tick(): Invader[] {
    const moved: Invader[] = [];
    if (this.alive === 0) return moved;
    this.budget += 0.5 + (0.5 * this.alive) / this.invaders.length;
    while (this.budget >= 1 && this.alive > 0) {
      this.budget--;
      moved.push(this.step());
    }
    return moved;
  }

  private step(): Invader {
    let i = this.nextAlive(this.cursor);
    if (i < 0) {
      this.endPass();
      i = this.nextAlive(0);
    }
    const inv = this.invaders[i];
    if (this.dy) inv.y += this.dy;
    else inv.x += this.stepX();
    inv.frame ^= 1;
    this.cursor = i + 1;
    return inv;
  }

  /** The arcade's last invader moves 3px instead of 2 going right; alternating 2 and 3 halves that boost. */
  private stepX(): number {
    if (this.alive !== 1 || this.dx < 0) return this.dx;
    this.lastStepWide = !this.lastStepWide;
    return this.lastStepWide ? 3 : 2;
  }

  private nextAlive(from: number): number {
    for (let i = from; i < this.invaders.length; i++) if (this.invaders[i].alive) return i;
    return -1;
  }

  private endPass(): void {
    if (this.dy) {
      this.dy = 0;
      return;
    }
    let minX = W;
    let maxX = 0;
    for (const inv of this.invaders) {
      if (!inv.alive) continue;
      const b = bounds(inv);
      minX = Math.min(minX, b.x);
      maxX = Math.max(maxX, b.x + b.w);
    }
    const step = this.alive === 1 && this.dx > 0 ? 3 : this.dx;  // worst case of stepX()
    if ((step > 0 && maxX + step > W - EDGE) || (step < 0 && minX + step < EDGE)) {
      this.dy = 8;
      this.dx = -this.dx;
    }
  }

  /** Lowest living invader in a column (1-based, as in the arcade's column tables). */
  bottomOf(col: number): Invader | null {
    for (let row = 0; row < ROWS; row++) {
      const inv = this.invaders[row * COLS + col - 1];
      if (inv.alive) return inv;
    }
    return null;
  }

  /** 1-based column whose centre is closest to x. */
  columnNear(x: number): number {
    let best = 1;
    let bestD = Infinity;
    for (const inv of this.invaders) {
      if (!inv.alive) continue;
      const b = bounds(inv);
      const d = Math.abs(b.x + b.w / 2 - x);
      if (d < bestD) {
        bestD = d;
        best = inv.col + 1;
      }
    }
    return best;
  }
}
