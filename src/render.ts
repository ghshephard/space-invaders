import { GROUND_Y, H, PLAYER_Y, UFO_Y, W } from './constants';
import { drawText, drawTextCentered } from './font';
import { Game } from './game';
import { kindOf } from './invaders';
import {
  BOMB_PLUNGER, BOMB_ROLLING, BOMB_SQUIGGLY, CRAB, OCTOPUS, PLAYER, PLAYER_EXPLODE, SQUID, Sprite, UFO, UFO_BOMB, UFO_EXPLODE,
} from './sprites';

const BOMB_FRAMES = [BOMB_ROLLING, BOMB_PLUNGER, BOMB_SQUIGGLY];

/** Colored cellophane strips from the arcade cabinet, applied by multiplying over the white image. */
const BANDS: [string, number, number, number, number][] = [
  ['#ff3030', 0, 32, W, 24],
  ['#30ff30', 0, 184, W, 56],
  ['#30ff30', 0, 240, 136, 16],
];

const pad = (n: number) => String(n).padStart(4, '0');

function blit(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number): void {
  ctx.drawImage(s.img, Math.round(x), Math.round(y));
}

export function render(ctx: CanvasRenderingContext2D, g: Game, touch: boolean): void {
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';

  drawText(ctx, 'SCORE<1>', 8, 8);
  drawText(ctx, 'HI-SCORE', 88, 8);
  drawText(ctx, 'SCORE<2>', 160, 8);
  drawText(ctx, pad(g.score), 24, 24);
  drawText(ctx, pad(g.hi), 104, 24);

  if (g.state === 'title') drawTitle(ctx, g, touch);
  else drawPlayfield(ctx, g, touch);

  for (let x = 0; x < W; x++) if (g.ground[x]) ctx.fillRect(x, GROUND_Y, 1, 1);
  if (g.state !== 'title') {
    drawText(ctx, String(Math.max(g.lives, 0)), 8, 241);
    for (let i = 0; i < Math.min(g.lives - 1, 6); i++) blit(ctx, PLAYER, 24 + i * 16, 241);
  }
  drawText(ctx, 'CREDIT 00', 136, 241);

  if (g.paused) {
    ctx.fillStyle = '#000';
    ctx.fillRect(64, 116, 96, 24);
    ctx.fillStyle = '#fff';
    drawTextCentered(ctx, 'PAUSED', 124, W);
  }

  ctx.globalCompositeOperation = 'multiply';
  for (const [color, x, y, w, h] of BANDS) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawTitle(ctx: CanvasRenderingContext2D, g: Game, touch: boolean): void {
  drawTextCentered(ctx, 'PLAY', 64, W);
  drawTextCentered(ctx, 'SPACE INVADERS', 88, W);
  drawTextCentered(ctx, '*SCORE ADVANCE TABLE*', 112, W);
  const rows: [Sprite, string][] = [
    [UFO, '=? MYSTERY'],
    [SQUID[0], '=30 POINTS'],
    [CRAB[0], '=20 POINTS'],
    [OCTOPUS[0], '=10 POINTS'],
  ];
  rows.forEach(([s, text], i) => {
    const y = 128 + i * 16;
    blit(ctx, s, 74 - s.w / 2, y);
    drawText(ctx, text, 88, y);
  });
  if ((g.frame >> 5) % 2 === 0) {
    drawTextCentered(ctx, touch ? 'TAP FIRE TO START' : 'PRESS FIRE TO START', 208, W);
  }
  if (!touch) drawTextCentered(ctx, 'S FOR SETTINGS', 224, W);
}

function drawPlayfield(ctx: CanvasRenderingContext2D, g: Game, touch: boolean): void {
  const ufo = g.ufo;
  if (ufo.active) blit(ctx, UFO, ufo.box.x, UFO_Y);
  else if (ufo.exploding > 0) blit(ctx, UFO_EXPLODE, ufo.box.x, UFO_Y);
  else if (ufo.showScore > 0) drawText(ctx, String(ufo.points), ufo.box.x - 4, UFO_Y);

  for (const inv of g.formation.invaders) {
    if (!inv.alive) continue;
    const k = kindOf(inv);
    blit(ctx, k.frames[inv.frame], inv.x + k.offset, inv.y);
  }
  if (g.invaderExplosion) blit(ctx, g.invaderExplosion.sprite, g.invaderExplosion.x, g.invaderExplosion.y);

  g.shields.draw(ctx);

  if (g.state === 'dying') blit(ctx, PLAYER_EXPLODE[(g.frame >> 3) & 1], g.playerX - 1, PLAYER_Y);
  else if (g.state === 'playing' || g.state === 'waveClear') blit(ctx, PLAYER, g.playerX, PLAYER_Y);

  if (g.shot.active) ctx.fillRect(g.shot.x, g.shot.y, 1, 4);
  g.bombs.forEach((b, type) => {
    if (b.active) blit(ctx, BOMB_FRAMES[type][(b.anim >> 2) & 3], b.x, b.y);
  });
  if (ufo.bomb.active) blit(ctx, UFO_BOMB[(ufo.bomb.anim >> 2) & 1], ufo.bomb.x, ufo.bomb.y);
  for (const f of g.fx) blit(ctx, f.sprite, f.x, f.y);

  if (g.state === 'gameover') {
    drawTextCentered(ctx, 'GAME OVER', 44, W);
    if (g.stateTimer === 0 && (g.frame >> 5) % 2 === 0) {
      drawTextCentered(ctx, touch ? 'TAP FIRE TO PLAY' : 'PRESS FIRE TO PLAY', 124, W);
    }
  }
}
