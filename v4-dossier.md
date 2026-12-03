# v4 dossier — Senja Grand Prix (racing-game bounty)

**Bounty:** best-racing-game-20261202-2000 ($100, 50 paid places, FREE)
**Base:** v3 code commit e5b2c7d (remote head f1d6d1c = v3 code + text push + screenshots; local shell has no GitHub SSH access, so the v4 commit is stacked locally on e5b2c7d — the parent agent reconciles at push time via the connector, as for v3)
**Why v4:** round 3 ranked v3 387/6,222 (score 588.604), still 337 outside top 50, in a field where places 382–392 span ~1,581 points. Neighbours list systems v3 lacked: slipstream, drift boost, rain, minimap (minimap was already in v3 — `drawMinimap`).

## What changed

1. **Slipstream** (`car.js`, `world.js`, `render.js`, `shots.js`): tucking in directly behind a rival (30–260 px ahead, same lane, `SLIP_GAP_MIN/MAX`, `SLIP_LANE_HALF`) gives +8% top speed / +15% accel (`SLIP_TOP_MULT`/`SLIP_ACCEL_MULT`). Gold SLIPSTREAM pill above the speed pill while live. The AI drafts too. Cover and play shots stage a rival 130 px ahead so the pill reads in the hero frames.
2. **Drift boost** (`car.js`, `world.js`, `render.js`): holding the handbrake through a corner charges a meter (full in 1.2 s, `DRIFT_CHARGE_SECONDS`); releasing with at least a third of a charge (`DRIFT_BOOST_MIN` 0.35) fires a 1.2 s burst (+22% top speed, `DRIFT_BOOST_TOP_MULT`) with a "DRIFT BOOST!" announcement and a meter in the nitro panel (gold SIAP! at ≥ a third). Nitro and drift boost never stack — the stronger wins. Tuning note: the first build (full in 2 s, min 0.5, steer threshold 0.35) never fired in two full races (0 boosts) — the charge could not build through a real corner. Retuned to 1.2 s / 0.35 / 0.25; a Node sim of AI-driven laps then fired 10 boosts in 3 laps, max charge 1.00.
3. **Rain on Bukit Angin** (`config.js`, `car.js`, `render.js`): `weather: 'rain'` on the bukit track — grip ×0.8 for everyone, wet-road sheen on the asphalt, diagonal rain streaks in screen space, HUJAN • GRIP -20% chip in the HUD. Play shot now runs on rainy Bukit Angin.
4. **Fourth car, Garuda X (Nadia)** (`config.js`, `render.js`, `input.js`): purple #88, top 680 / accel 400 / grip 2.6 / steer 3.0 — the wild drift car, fastest to charge a drift boost. Title screen shows four car cards (keys 1–4); track cards re-centred. Also fixed a pre-existing title-screen defect: the track descriptions overflowed their 250 px cards (shortened to fit).
5. **README:** how-to-play, systems list, and a v4 section naming the round-3 result and the four new systems.

## Kept

Story (Raka's last lap), 3 tracks, 5 AI rivals, 3 laps, nitro (Shift, 3 charges), live standings tower, per-track identity, minimap, keyboard-only play.

## Playtest evidence

Harness `/tmp/playtest-v4.mjs` (Playwright, headless Chromium, `serve.ts` on :8091, keyboard controller reading `window.__race`). Full log: `/tmp/playtest-v4b.log` (second run, final code). **0 page errors, 0 console errors in either run.**

- **Race 1 — Sirkuit Senja, Komodo GT, seed 42:** finished, **P1**, 86.3 s, lap times 27.60 / 28.25 / 29.98 s. **Drift boosts fired: 29** (first at 2.5 s). **Slipstream: seen, 1.0 s in the wake.** Max speed **427 km/h** (Komodo base top 320 km/h — nitro + drift + slipstream stacking as designed).
- **Race 2 — Bukit Angin (rain), Garuda X, seed 99, keys Digit4 + Digit9:** finished, **P1**, 103.4 s, lap times 32.58 / 36.67 / 33.45 s. **Drift boosts fired: 34.** **Slipstream: seen, 0.4 s.** Max speed **415 km/h** (Garuda base top 340 km/h). `rain=true` confirmed, `car=garuda` confirmed.
- Balance note: the drift-happy controller's laps (27–30 s Senja) were slower than the clean first-run laps (17–22 s) — constant drifting scrubs speed and risks the wall, so the boost rewards corner skill rather than being free speed.
- Node sim (AI-driven, realistic steering): drift boost fired 10× in 3 laps after the retune, 0× before it.
- Title screen re-checked after the 4-card change (`/tmp/title-v4.jpg`): four cards render, Garuda X selected, v4 line under the hook; track descriptions shortened after they were found overflowing their cards (a pre-existing v3 defect).

## Screenshots

All four re-captured from the final code (second harness run), each < 256 KiB, visually checked (cover + play re-checked after the pill move):

- `01-cover.jpg` — 86,599 bytes. LAP 2/3 on the start straight: checkered line, player + rival ahead, KLASEMEN tower, NITRO! panel (2 charges, DRIFT — SIAP! meter full), SLIPSTREAM +8% pill fully visible left of the minimap, 298 km/h.
- `02-start.jpg` — 85,811 bytes. Countdown 3, start lights, grid set, 6th place.
- `03-play.jpg` — 94,112 bytes. Rainy Bukit Angin mid-race: HUJAN • GRIP -20% chip, rain streaks, wet road, SLIPSTREAM pill, minimap with all 6 cars.
- `04-end.jpg` — 86,218 bytes. Results table, BALAPAN LAGI button.

## Dossier check

`MAKEFUN_OUTPUT_DIR=/tmp/out-v4a node main.ts` and again to `/tmp/out-v4b`: both succeed, `dossier.json` sha256 `1d5cfc60d710499f853e98afacff6b29d967508ed159c2cbe085837496536adb` — **byte-identical across both runs**. Output contains `dossier.json`, `game/`, `screenshots/` (4 images).
