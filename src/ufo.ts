import { W, UFO_Y } from './constants';

/** Mystery-ship value table, indexed by the number of shots the player has fired. */
const SCORE_TABLE = [100, 50, 50, 100, 150, 100, 100, 50, 300, 100, 100, 100, 50, 150, 100];

export const UFO_INTERVAL = 25 * 60;
const SPEED = 0.75;
const BOMB_RELOAD = 50;

export type UfoEvent = 'spawn' | 'leave' | 'bomb' | null;

export class Ufo {
  active = false;
  x = 0;
  dir = 1;
  timer = UFO_INTERVAL;
  exploding = 0;
  showScore = 0;
  points = 0;
  bomb = { active: false, x: 0, y: 0, anim: 0, travel: 0 };
  private reload = BOMB_RELOAD;

  reset(): void {
    this.active = false;
    this.exploding = 0;
    this.showScore = 0;
    this.timer = UFO_INTERVAL;
    this.bomb.active = false;
  }

  get box() {
    return { x: Math.round(this.x), y: UFO_Y, w: 16, h: 7 };
  }

  /** Advances the ship; `canSpawn` reflects the arcade rule of needing 8+ invaders left. */
  update(canSpawn: boolean, shotsFired: number, playerCenter: number): UfoEvent {
    if (this.exploding > 0) {
      if (--this.exploding === 0) this.showScore = 60;
      return null;
    }
    if (this.showScore > 0) {
      this.showScore--;
      return null;
    }
    if (!this.active) {
      if (--this.timer <= 0 && canSpawn) {
        this.active = true;
        this.dir = shotsFired % 2 === 0 ? 1 : -1;
        this.x = this.dir > 0 ? 8 : W - 24;
        this.reload = BOMB_RELOAD;
        return 'spawn';
      }
      return null;
    }
    this.x += this.dir * SPEED;
    if (this.x < 8 || this.x > W - 24) {
      this.active = false;
      this.timer = UFO_INTERVAL;
      return 'leave';
    }
    if (--this.reload <= 0 && !this.bomb.active) {
      const centre = this.x + 8;
      if (Math.abs(centre - playerCenter) < 20 || Math.random() < 1 / 90) {
        this.bomb.active = true;
        this.bomb.x = Math.round(centre) - 1;
        this.bomb.y = UFO_Y + 8;
        this.bomb.anim = 0;
        this.bomb.travel = 0;
        this.reload = BOMB_RELOAD;
        return 'bomb';
      }
    }
    return null;
  }

  /** Destroys the ship and returns the points awarded. */
  hit(shotsFired: number): number {
    this.active = false;
    this.exploding = 24;
    this.timer = UFO_INTERVAL;
    this.points = SCORE_TABLE[shotsFired % SCORE_TABLE.length];
    return this.points;
  }
}
