import './style.css';
import { H, STEP_MS, W } from './constants';
import { Sound } from './audio';
import { Game } from './game';
import { Input } from './input';
import { render } from './render';
import { loadSettings } from './settings';
import { createSettingsPanel } from './settingsPanel';

const MUTE_KEY = 'invaders.muted';

const canvas = document.getElementById('screen') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const stage = document.getElementById('stage')!;
const pauseBtn = document.getElementById('btn-pause') as HTMLButtonElement;
const muteBtn = document.getElementById('btn-mute') as HTMLButtonElement;
const settingsBtn = document.getElementById('btn-settings') as HTMLButtonElement;

const touch = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
document.body.classList.toggle('touch', touch);

let storedMute = false;
try {
  storedMute = localStorage.getItem(MUTE_KEY) === '1';
} catch {
  /* storage unavailable */
}

const sound = new Sound(storedMute);
const input = new Input({
  onPause: () => togglePause(),
  onMute: () => toggleMute(),
  onGesture: () => sound.unlock(),
  onSettings: () => openSettings(),
});
const settings = loadSettings();
const game = new Game(input, sound, settings);
if (import.meta.env.DEV) (window as unknown as { game: Game }).game = game;

let pausedForSettings = false;
const settingsPanel = createSettingsPanel(settings, () => {
  input.enabled = true;
  if (pausedForSettings && game.paused) togglePause();
  pausedForSettings = false;
});

function openSettings(): void {
  if (settingsPanel.isOpen()) return;
  input.releaseAll();
  input.enabled = false;
  pausedForSettings = !game.paused && game.state !== 'title' && game.state !== 'gameover';
  if (pausedForSettings) togglePause();
  settingsPanel.open();
}

function updateButtons(): void {
  pauseBtn.textContent = game.paused ? 'RESUME' : 'PAUSE';
  pauseBtn.setAttribute('aria-label', game.paused ? 'Resume' : 'Pause');
  muteBtn.textContent = sound.muted ? 'SOUND OFF' : 'SOUND ON';
  muteBtn.setAttribute('aria-pressed', String(sound.muted));
}

function togglePause(): void {
  game.togglePause();
  updateButtons();
}

function toggleMute(): void {
  sound.setMuted(!sound.muted);
  try {
    localStorage.setItem(MUTE_KEY, sound.muted ? '1' : '0');
  } catch {
    /* storage unavailable */
  }
  updateButtons();
}

pauseBtn.addEventListener('click', () => {
  sound.unlock();
  togglePause();
  pauseBtn.blur();
});
muteBtn.addEventListener('click', () => {
  sound.unlock();
  toggleMute();
  muteBtn.blur();
});
settingsBtn.addEventListener('click', () => {
  settingsBtn.blur();
  openSettings();
});

input.bindButton(document.getElementById('btn-left')!, 'left');
input.bindButton(document.getElementById('btn-right')!, 'right');
input.bindButton(document.getElementById('btn-fire')!, 'fire');
canvas.addEventListener('pointerdown', () => sound.unlock());

document.addEventListener('visibilitychange', () => {
  if (document.hidden && !game.paused) togglePause();
});

/** Integer scaling when there is room for it keeps every arcade pixel the same size. */
function fit(): void {
  const r = stage.getBoundingClientRect();
  let scale = Math.min(r.width / W, r.height / H);
  if (scale >= 2) scale = Math.floor(scale);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
new ResizeObserver(fit).observe(stage);
fit();

let last = performance.now();
let acc = 0;
function frame(now: number): void {
  acc += Math.min(now - last, 250);
  last = now;
  while (acc >= STEP_MS) {
    game.update();
    acc -= STEP_MS;
  }
  render(ctx, game, touch);
  requestAnimationFrame(frame);
}
updateButtons();
requestAnimationFrame(frame);
