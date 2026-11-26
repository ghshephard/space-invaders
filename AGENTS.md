# Space Invaders

Classic 1978-style Space Invaders in TypeScript + HTML5 Canvas, built with Vite. No game framework.

- `src/main.ts` – bootstrap, 60 Hz fixed-timestep loop, canvas scaling, pause/mute buttons
- `src/game.ts` – state machine (title, playing, dying, waveClear, gameover), player, shots, bombs, collisions, scoring
- `src/invaders.ts` – 5x11 rack; one invader moves per tick (the arcade ripple), drop-and-reverse at the edges
- `src/bunkers.ts` – the four bunkers as one pixel mask that shots, bombs, and invaders erase
- `src/ufo.ts` – mystery ship: crosses every ~25 s, arcade score table, and (unlike the arcade) drops bombs
- `src/audio.ts` – Web Audio synthesized effects (march beat, shots, explosions, UFO siren)
- `src/render.ts`, `src/sprites.ts`, `src/font.ts` – 224x256 logical screen, sprites and 5x7 font defined in code,
  colored cabinet bands applied with a `multiply` overlay
- `src/input.ts` – keyboard plus on-screen touch buttons (shown when the device has a coarse pointer/touch)
- `src/settings.ts`, `src/settingsPanel.ts` – 1-20 difficulty levels (march pace, alien fire rate, late-wave
  bombs, alien bullet speed, shot speed) and the dialog that edits them (SETTINGS button or S key).
  Level 20 is the original arcade; for ramping values, each level keeps 5% of the arcade speed-up and levels
  below 10 also slow the starting rate (to 40% at level 1)

High score, mute, and settings live in `localStorage` (`invaders.hiscore`, `invaders.muted`, `invaders.settings`).
In dev builds the game object is exposed as `window.game` for debugging.

## Source control

Committed to GitHub: https://github.com/ghshephard/space-invaders (branch `main`). This site is deployed,
so commit and push every change.

## Local development

`bun install` (first time), then `bun run dev` and open http://localhost:5173/invaders/.

## Deploying

Live at https://www.vorga.org/invaders/ (also https://space-invaders-3ny.pages.dev/invaders/).

- Host: Cloudflare Pages, project `space-invaders` (account gordon@shephard.org).
- Steps: `bun run deploy` (type-checks, builds into `dist/invaders/` because Vite `base` is `/invaders/`,
  writes `dist/_redirects` sending `/` to `/invaders/`, then runs `wrangler pages deploy dist --branch main`).
- Verify: `curl -s https://www.vorga.org/invaders/ | grep assets/`

### How www.vorga.org/invaders reaches this project

vorga.org DNS is at DigitalOcean (not a Cloudflare zone), so Worker routes are not available. Instead the
vorga homepage project (`~/vorga`, Pages project `vorga`) has a Pages Function at
`functions/invaders/[[path]].ts` that proxies `/invaders/*` to `space-invaders-3ny.pages.dev`. Deploying this
repo does not require redeploying vorga. If the pages.dev hostname ever changes, update that function.
