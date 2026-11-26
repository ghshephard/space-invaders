import { GROUND_Y, PLAYER_MAX_X, PLAYER_MIN_X, PLAYER_Y, SHIELD_Y, SHOT_TOP, W } from './constants';
import { Shields } from './bunkers';
import { Formation, bounds, kindOf } from './invaders';
import { Ufo } from './ufo';
import { Sound } from './audio';
import { Input } from './input';
import { BOMB_EXPLODE, INVADER_EXPLODE, SHOT_EXPLODE, Sprite } from './sprites';
import { Settings, rampKeep, rampedRate, speedFactor } from './settings';

export type State = 'title' | 'playing' | 'dying' | 'waveClear' | 'gameover';

export interface Bomb {
  active: boolean;
  x: number;
  y: number;
  anim: number;
  /** Fractional pixels carried between frames, since bomb speeds aren't whole numbers. */
  travel: number;
}

export interface Fx {
  sprite: Sprite;
  x: number;
  y: number;
  t: number;
}

const HI_KEY = 'invaders.hiscore';

/** Arcade speeds in pixels per frame, scaled by the settings levels. */
const ARCADE_SHOT_SPEED = 4;
const ARCADE_BOMB_SPEED = 4;
const ARCADE_LATE_BOMB_BOOST = 1;
const ARCADE_UFO_BOMB_SPEED = 3;
const EXTRA_LIFE_AT = 1500;

/** Arcade column sequences (1-based) for the plunger and squiggly shots. */
const PLUNGER_COLS = [1, 7, 1, 1, 1, 4, 11, 1, 6, 3, 1, 1, 11, 9, 2, 8];
const SQUIGGLY_COLS = [11, 1, 6, 3, 1, 1, 11, 9, 2, 8, 2, 11, 4, 7, 10];

/** [invaders remaining at least, frames between march notes] */
const MARCH_DELAYS: [number, number][] = [
  [50, 52], [43, 46], [36, 39], [28, 34], [22, 28], [17, 24], [13, 21], [10, 19],
  [8, 16], [7, 14], [6, 13], [5, 12], [4, 11], [3, 9], [2, 7], [1, 5],
];

/** Applies a level to an arcade interval in frames by scaling its frequency (see rampedRate). */
function rampedInterval(level: number, start: number, arcade: number): number {
  return 1 / rampedRate(level, 1 / start, 1 / arcade);
}

function marchDelay(alive: number, level: number): number {
  let d = 5;
  for (const [n, frames] of MARCH_DELAYS) {
    if (alive >= n) {
      d = frames;
      break;
    }
  }
  return rampedInterval(level, MARCH_DELAYS[0][1], d);
}

function reloadRate(score: number, level: number): number {
  let d = 7;
  if (score < 200) d = 48;
  else if (score < 1000) d = 16;
  else if (score < 2000) d = 11;
  else if (score < 3000) d = 8;
  return rampedInterval(level, 48, d);
}

function overlap(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function loadHi(): number {
  try {
    return Number(localStorage.getItem(HI_KEY)) || 0;
  } catch {
    return 0;
  }
}

export class Game {
  state: State = 'title';
  paused = false;
  score = 0;
  hi = loadHi();
  lives = 3;
  wave = 0;
  frame = 0;
  stateTimer = 0;

  playerX = PLAYER_MIN_X;
  shot = { active: false, x: 0, y: 0, travel: 0 };
  /** Rolling, plunger, squiggly: at most one of each on screen, as in the arcade. */
  bombs: Bomb[] = [0, 1, 2].map(() => ({ active: false, x: 0, y: 0, anim: 0, travel: 0 }));
  fx: Fx[] = [];
  invaderExplosion: Fx | null = null;
  ground = new Uint8Array(W).fill(1);

  formation = new Formation();
  shields = new Shields();
  ufo = new Ufo();

  private shotsFired = 0;
  private extraGiven = false;
  private reload = 0;
  private bombTurn = 0;
  private plungerIdx = 0;
  private squigglyIdx = 0;
  private marchTimer = 0;
  private invaded = false;

  constructor(private input: Input, private sound: Sound, private settings: Settings) {}

  togglePause(): void {
    if (this.state === 'title' || this.state === 'gameover') return;
    this.paused = !this.paused;
    if (this.paused) {
      this.input.releaseAll();
      this.sound.suspend();
    } else {
      this.sound.resume();
    }
  }

  update(): void {
    const pressed = this.input.consumeFirePress();
    if (this.paused) return;
    this.frame++;
    this.fx = this.fx.filter((f) => --f.t > 0);

    switch (this.state) {
      case 'title':
        if (pressed) this.startGame();
        break;
      case 'gameover':
        if (this.stateTimer > 0) this.stateTimer--;
        else if (pressed) this.startGame();
        break;
      case 'waveClear':
        if (--this.stateTimer <= 0) this.nextWave();
        break;
      case 'dying':
        if (--this.stateTimer <= 0) this.afterDeath();
        break;
      case 'playing':
        this.tick();
        break;
    }
  }

  private startGame(): void {
    this.score = 0;
    this.lives = 3;
    this.wave = 0;
    this.extraGiven = false;
    this.shotsFired = 0;
    this.ground.fill(1);
    this.nextWave();
  }

  private nextWave(): void {
    this.wave++;
    this.formation.reset(this.wave);
    this.shields.reset();
    this.ufo.reset();
    this.sound.ufoStop();
    this.sound.resetMarch();
    this.clearProjectiles();
    this.fx = [];
    this.invaderExplosion = null;
    this.playerX = PLAYER_MIN_X;
    this.reload = 60;
    this.marchTimer = 0;
    this.state = 'playing';
  }

  private clearProjectiles(): void {
    this.shot.active = false;
    for (const b of this.bombs) b.active = false;
    this.ufo.bomb.active = false;
  }

  private tick(): void {
    const input = this.input;
    if (input.left && !input.right) this.playerX = Math.max(PLAYER_MIN_X, this.playerX - 1);
    if (input.right && !input.left) this.playerX = Math.min(PLAYER_MAX_X, this.playerX + 1);

    if (input.fire && !this.shot.active && !this.invaderExplosion) {
      this.shot = { active: true, x: this.playerX + 6, y: PLAYER_Y - 4, travel: 0 };
      this.shotsFired++;
      this.sound.shoot();
    }

    if (this.invaderExplosion) {
      if (--this.invaderExplosion.t <= 0) this.invaderExplosion = null;
    } else {
      for (const inv of this.formation.tick(this.settings.marchPace)) {
        const b = bounds(inv);
        if (b.y + b.h > SHIELD_Y) this.shields.clearRect(b.x, b.y, b.w, b.h);
        if (b.y + b.h >= PLAYER_Y) {
          this.invaded = true;
          this.killPlayer();
          return;
        }
      }
    }

    if (--this.marchTimer <= 0 && this.formation.alive > 0) {
      this.sound.march();
      this.marchTimer = marchDelay(this.formation.alive, this.settings.marchPace);
    }

    this.updateShot();
    if (this.state !== 'playing') return;
    this.fireBombs();
    this.updateBombs();
    if (this.state !== 'playing') return;

    switch (this.ufo.update(this.formation.alive >= 8, this.shotsFired, this.playerX + 6)) {
      case 'spawn':
        this.sound.ufoStart();
        break;
      case 'leave':
        this.sound.ufoStop();
        break;
      case 'bomb':
        this.sound.ufoBomb();
        break;
    }
    if (this.ufo.bomb.active) {
      this.moveBomb(this.ufo.bomb, ARCADE_UFO_BOMB_SPEED * speedFactor(this.settings.bulletSpeed));
    }
    if (this.state !== 'playing') return;

    if (this.formation.alive === 0 && !this.invaderExplosion) {
      this.state = 'waveClear';
      this.stateTimer = 90;
      this.ufo.active = false;
      this.sound.ufoStop();
      this.clearProjectiles();
    }
  }

  private addScore(n: number): void {
    this.score += n;
    if (this.score > this.hi) this.hi = this.score;
    if (!this.extraGiven && this.score >= EXTRA_LIFE_AT) {
      this.extraGiven = true;
      this.lives++;
      this.sound.extraLife();
    }
  }

  private updateShot(): void {
    const shot = this.shot;
    shot.travel += ARCADE_SHOT_SPEED * speedFactor(this.settings.shotSpeed);
    while (shot.travel >= 1 && shot.active) {
      shot.travel--;
      shot.y--;
      this.checkShot();
    }
  }

  private checkShot(): void {
    const shot = this.shot;
    const { x, y } = shot;

    for (const b of [...this.bombs, this.ufo.bomb]) {
      if (b.active && overlap(x, y, 1, 4, b.x, b.y, 3, 7)) {
        b.active = false;
        shot.active = false;
        this.fx.push({ sprite: SHOT_EXPLODE, x: x - 3, y: y - 2, t: 16 });
        return;
      }
    }

    for (const inv of this.formation.invaders) {
      if (!inv.alive) continue;
      const b = bounds(inv);
      if (overlap(x, y, 1, 4, b.x, b.y, b.w, b.h)) {
        this.formation.kill(inv);
        this.addScore(kindOf(inv).points);
        this.invaderExplosion = { sprite: INVADER_EXPLODE, x: Math.round(b.x + b.w / 2 - 6.5), y: inv.y, t: 16 };
        shot.active = false;
        this.sound.invaderKilled();
        return;
      }
    }

    if (this.ufo.active) {
      const u = this.ufo.box;
      if (overlap(x, y, 1, 4, u.x, u.y, u.w, u.h)) {
        this.addScore(this.ufo.hit(this.shotsFired));
        shot.active = false;
        this.sound.ufoStop();
        this.sound.ufoHit();
        return;
      }
    }

    const hit = this.shields.hit(x, y, 1, 4, false);
    if (hit) {
      this.shields.erase(SHOT_EXPLODE, x - 3, hit.y - 5);
      this.fx.push({ sprite: SHOT_EXPLODE, x: x - 3, y: hit.y - 5, t: 12 });
      shot.active = false;
      return;
    }

    if (y <= SHOT_TOP) {
      this.fx.push({ sprite: SHOT_EXPLODE, x: x - 3, y: SHOT_TOP - 2, t: 16 });
      shot.active = false;
    }
  }

  private fireBombs(): void {
    if (--this.reload > 0) return;
    let type = -1;
    for (let k = 0; k < 3; k++) {
      const t = (this.bombTurn + k) % 3;
      if (!this.bombs[t].active) {
        type = t;
        break;
      }
    }
    if (type < 0) return;
    this.bombTurn = (type + 1) % 3;

    let col: number;
    if (type === 0) col = this.formation.columnNear(this.playerX + 6);
    else if (type === 1) {
      if (this.formation.alive === 1) return;
      col = PLUNGER_COLS[this.plungerIdx++ % PLUNGER_COLS.length];
    } else col = SQUIGGLY_COLS[this.squigglyIdx++ % SQUIGGLY_COLS.length];

    const inv = this.formation.bottomOf(col);
    if (!inv) {
      this.reload = 4;
      return;
    }
    const b = bounds(inv);
    Object.assign(this.bombs[type], { active: true, x: b.x + Math.floor(b.w / 2) - 1, y: b.y + 8, anim: 0, travel: 0 });
    this.reload = reloadRate(this.score, this.settings.fireRate);
  }

  private updateBombs(): void {
    const factor = speedFactor(this.settings.bulletSpeed);
    const boost = this.formation.alive <= 8 ? ARCADE_LATE_BOMB_BOOST * rampKeep(this.settings.lateWave) : 0;
    const speed = (ARCADE_BOMB_SPEED + boost) * factor;
    for (const b of this.bombs) {
      if (b.active) this.moveBomb(b, speed);
      if (this.state !== 'playing') return;
    }
  }

  /** Moves a bomb one pixel at a time so it can't skip past anything it should hit. */
  private moveBomb(b: Bomb, speed: number): void {
    b.anim++;
    b.travel += speed;
    while (b.travel >= 1 && b.active && this.state === 'playing') {
      b.travel--;
      b.y++;
      this.checkBomb(b);
    }
  }

  private checkBomb(b: Bomb): void {
    if (overlap(b.x, b.y, 3, 7, this.playerX, PLAYER_Y, 13, 8)) {
      b.active = false;
      this.killPlayer();
      return;
    }
    const hit = this.shields.hit(b.x, b.y, 3, 7, true);
    if (hit) {
      this.shields.erase(BOMB_EXPLODE, b.x - 2, hit.y - 2);
      this.fx.push({ sprite: BOMB_EXPLODE, x: b.x - 2, y: hit.y - 2, t: 12 });
      b.active = false;
      return;
    }
    if (b.y + 7 >= GROUND_Y) {
      const ex = b.x - 2;
      const ey = GROUND_Y - 7;
      for (let sx = 0; sx < BOMB_EXPLODE.w; sx++) {
        const gx = ex + sx;
        if (gx >= 0 && gx < W && BOMB_EXPLODE.mask[(BOMB_EXPLODE.h - 1) * BOMB_EXPLODE.w + sx]) this.ground[gx] = 0;
      }
      this.fx.push({ sprite: BOMB_EXPLODE, x: ex, y: ey, t: 12 });
      b.active = false;
    }
  }

  private killPlayer(): void {
    if (this.state !== 'playing') return;
    this.state = 'dying';
    this.stateTimer = this.invaded ? 150 : 120;
    this.ufo.active = false;
    this.clearProjectiles();
    this.sound.ufoStop();
    this.sound.playerDeath();
  }

  private afterDeath(): void {
    this.lives = this.invaded ? 0 : this.lives - 1;
    this.invaded = false;
    if (this.lives <= 0) {
      this.state = 'gameover';
      this.stateTimer = 120;
      try {
        localStorage.setItem(HI_KEY, String(this.hi));
      } catch {
        /* storage unavailable */
      }
      return;
    }
    this.playerX = PLAYER_MIN_X;
    this.reload = 60;
    this.state = 'playing';
  }
}
