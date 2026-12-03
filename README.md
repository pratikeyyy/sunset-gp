# Sunset GP — 3-Lap Circuit Racer

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/pratikeyyy/sunset-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/pratikeyyy/sunset-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Entry for make.fun bounty **"Make the best racing game"**
(https://make.fun/bounty/best-racing-game-20261202-2000) — $100, 50 places paid.

## The game

A complete, original top-down circuit racer that plays offline in a desktop browser
from its own files. No network requests, no libraries, no copied art or names.

- **You** (orange) vs 3 AI rivals — Maya, Ravi, Zoe — over **3 laps** of a sunset circuit
- **Lap counter, position (P1/4), race time, best lap, speed in km/h, live minimap**
- Checkered **start/finish line** (with checkpoint counting, so cutting the track
  cannot fake a lap), red/white kerbs, off-track grass slowdown, car-to-car shunts,
  skid marks, dust, **nitro pads** on the track
- Countdown 3-2-1-GO, pause, results table, best race time saved in the browser
- **Sound**: synthesised WebAudio engine hum, countdown beeps, lap chime, nitro
  whoosh, finish fanfare (M to mute). Nothing is downloaded.
- **Controls**: Arrow keys / WASD to drive, P pause, R restart, M mute.
  Touch pedals appear on touch screens.
- Title screen, pause screen and results screen; screen-reader status announcements.

## Files

- `game/` — the playable game (`index.html` + `src/*.js`, ES modules, no build step)
- `game/src/shots.js` — deterministic `?shot=start|play|duel|end&seed=N` scenes;
  the 4 screenshots are real renders of the game's own code, staged by an autopilot
- `screenshots/` — `1-start.jpg`, `2-play.jpg`, `3-duel.jpg`, `4-finish.jpg`
  (each under the 256 KiB cap; the first by name is the cover)
- `main.ts` — the kit's hand-in program (copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`)
- `vendor/makefun-game.ts` — copied from the bounty kit, unchanged
- `serve.ts` — tiny local static server for testing
- `shots.json` — the 4 screenshot scenes and their URLs
- `LICENSE` — MIT (Pratik Kumar)

## Play it

```
node serve.ts            # serves game/ on http://localhost:8080
```

Or open `game/index.html` directly from disk (ES modules need http(s) or
`file://` with module support — the server is the reliable way).

## Verify it (what was already done here)

- `node --input-type=module --check` passes on all 9 game sources.
- Headless Chromium (Playwright): all 4 `?shot=` scenes render with
  **zero console/page errors**; a live keyboard-driven race (Space to start,
  arrows to drive) also runs with zero errors.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` exits 0 and writes a valid `dossier.json`.
- The kit's local pre-submit check passes: competition open, snapshot caps,
  MIT licence, `main.ts` (Node 22) entrypoint. It **fails only on
  `transcripts_present`** — the transcript bundle can only be made from the
  recorded agent session that built this entry (see SUBMIT.md). That is a
  submission-time step, not a code problem.

## Submission

See [SUBMIT.md](./SUBMIT.md) — exact steps, in order. Deadline:
**Thu 3 Dec 2026, 20:00 UTC (Fri 4 Dec, 01:30 IST)**. No entry fee.
