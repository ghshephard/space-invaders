import { W, SHIELD_Y, SHIELD_H } from './constants';
import { BUNKER, Sprite } from './sprites';

export const BUNKER_XS = [32, 77, 122, 167];

/** The four bunkers as one pixel mask covering rows SHIELD_Y .. SHIELD_Y + SHIELD_H. */
export class Shields {
  mask = new Uint8Array(W * SHIELD_H);
  private img: HTMLCanvasElement;
  private imgCtx: CanvasRenderingContext2D;
  private pixels: ImageData;
  private dirty = true;

  constructor() {
    this.img = document.createElement('canvas');
    this.img.width = W;
    this.img.height = SHIELD_H;
    this.imgCtx = this.img.getContext('2d')!;
    this.pixels = this.imgCtx.createImageData(W, SHIELD_H);
    this.reset();
  }

  reset(): void {
    this.mask.fill(0);
    for (const bx of BUNKER_XS) {
      for (let y = 0; y < BUNKER.h; y++) {
        for (let x = 0; x < BUNKER.w; x++) {
          if (BUNKER.mask[y * BUNKER.w + x]) this.mask[y * W + bx + x] = 1;
        }
      }
    }
    this.dirty = true;
  }

  private at(x: number, y: number): number {
    const ly = y - SHIELD_Y;
    if (x < 0 || x >= W || ly < 0 || ly >= SHIELD_H) return 0;
    return this.mask[ly * W + x];
  }

  /** Returns the first solid pixel found in the rect, scanning in the given vertical direction. */
  hit(x: number, y: number, w: number, h: number, downward: boolean): { x: number; y: number } | null {
    if (y + h <= SHIELD_Y || y >= SHIELD_Y + SHIELD_H) return null;
    for (let i = 0; i < h; i++) {
      const yy = downward ? y + h - 1 - i : y + i;
      for (let xx = x; xx < x + w; xx++) if (this.at(xx, yy)) return { x: xx, y: yy };
    }
    return null;
  }

  /** Clears every pixel covered by the sprite's set pixels when drawn at (x, y). */
  erase(sprite: Sprite, x: number, y: number): void {
    for (let sy = 0; sy < sprite.h; sy++) {
      const ly = y + sy - SHIELD_Y;
      if (ly < 0 || ly >= SHIELD_H) continue;
      for (let sx = 0; sx < sprite.w; sx++) {
        const xx = x + sx;
        if (xx < 0 || xx >= W || !sprite.mask[sy * sprite.w + sx]) continue;
        this.mask[ly * W + xx] = 0;
      }
    }
    this.dirty = true;
  }

  clearRect(x: number, y: number, w: number, h: number): void {
    for (let yy = Math.max(y, SHIELD_Y); yy < Math.min(y + h, SHIELD_Y + SHIELD_H); yy++) {
      for (let xx = Math.max(x, 0); xx < Math.min(x + w, W); xx++) this.mask[(yy - SHIELD_Y) * W + xx] = 0;
    }
    this.dirty = true;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (this.dirty) {
      const d = this.pixels.data;
      for (let i = 0; i < this.mask.length; i++) {
        const v = this.mask[i] ? 255 : 0;
        d[i * 4] = v;
        d[i * 4 + 1] = v;
        d[i * 4 + 2] = v;
        d[i * 4 + 3] = v;
      }
      this.imgCtx.putImageData(this.pixels, 0, 0);
      this.dirty = false;
    }
    ctx.drawImage(this.img, 0, SHIELD_Y);
  }
}
