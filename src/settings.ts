export const MIN_LEVEL = 1;
export const MAX_LEVEL = 20;

export interface Settings {
  marchPace: number;
  marchBeat: number;
  fireRate: number;
  lateWave: number;
  bulletSpeed: number;
  shotSpeed: number;
}

export const DEFAULTS: Settings = {
  marchPace: 10,
  marchBeat: 10,
  fireRate: 10,
  lateWave: 10,
  bulletSpeed: 13,
  shotSpeed: 20,
};

export const SETTING_INFO: { key: keyof Settings; label: string; help: string }[] = [
  { key: 'marchPace', label: 'March pace', help: 'How fast the rack moves, and how much it speeds up as invaders die' },
  { key: 'marchBeat', label: 'March beat', help: 'Tempo of the four-note march sound, and how much it speeds up' },
  { key: 'fireRate', label: 'Alien fire rate', help: 'How often aliens fire, and how much more often as your score climbs' },
  { key: 'lateWave', label: 'Late-wave bombs', help: 'Extra bomb speed when 8 or fewer invaders are left' },
  { key: 'bulletSpeed', label: 'Alien bullet speed', help: 'How fast alien and UFO bombs fall' },
  { key: 'shotSpeed', label: 'Your shot speed', help: 'How fast your shots travel up the screen' },
];

const KEY = 'invaders.settings';

function clampLevel(v: unknown, fallback: number): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, n)) : fallback;
}

export function loadSettings(): Settings {
  const s = { ...DEFAULTS };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    for (const k of Object.keys(DEFAULTS) as (keyof Settings)[]) {
      if (k in saved) s[k] = clampLevel(saved[k], DEFAULTS[k]);
    }
  } catch {
    /* storage unavailable or corrupt: use defaults */
  }
  return s;
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable */
  }
}

/** Multiplier on a ramping rate's starting value: 0.4 at level 1, rising to 1 at level 10 and above. */
export function startScale(level: number): number {
  return Math.min(1, 0.4 + (0.6 * (level - 1)) / 9);
}

/** Fraction of the arcade's speed-up that is kept: 5% per level, so 100% at level 20. */
export function rampKeep(level: number): number {
  return level / MAX_LEVEL;
}

/** Fraction of arcade speed for projectiles: level / 20. */
export function speedFactor(level: number): number {
  return level / MAX_LEVEL;
}

/**
 * A rate that starts at `start` and would reach `arcade` in the original game (both per frame),
 * scaled by a 1-20 level.
 */
export function rampedRate(level: number, start: number, arcade: number): number {
  return startScale(level) * (start + rampKeep(level) * (arcade - start));
}
