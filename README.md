[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/roseszy/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/roseszy/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Senja Grand Prix — Raka's Last Lap

An original racing game for the [make.fun "Make the best racing game" bounty](https://make.fun/bounty/best-racing-game-20261202-2000).

**The story:** Raka, a young mechanic from the coastal town of Karang Senja, has one sunset to win the Golden Piston trophy and save his late father's garage from the bank. Three laps stand between Raka and the sunset — the finish line is the deadline.

**How to play:** pick a car and a track on the title screen (click, or keys 1/2/3 for cars and 7/8/9 for tracks), then drive with ↑/WASD. ↑ gas, ↓ brake/reverse, ←/→ steer, Space handbrake-drifts through the corners. P pauses, M mutes, R restarts instantly. First across the line after 3 laps wins.

**Systems inside:** 3 cars with genuinely different handling (Komodo GT balanced, Elang S fastest on the straights, Kancil R quickest out of corners); 3 tracks with different shapes and demands (Senja Circuit's beach straight and hairpin, Pasar Malam Oval's chicane, Bukit Angin's endless twist); 5 AI rivals with skill levels and gentle rubber-banding so the field stays close for a whole race; lap timing with best lap and best race saved in localStorage; drift with tyre smoke and skid marks, off-road dust, wall sparks, screen shake and speed lines; synthesised WebAudio engine, skid, countdown and fanfare sounds plus a driving bassline loop; 3-2-1-GO countdown start, pause/mute/instant restart; live positions, lap counter, speed readout and a minimap.

**Play it:** open `game/index.html` in a desktop browser — static files only, no build step, no network requests.

## Layout

- `game/` — the game: `index.html` plus `src/` (one file per job: `config`, `track`, `car`, `ai`, `world`, `render`, `particles`, `audio`, `input`, `shots`, `main`)
- `screenshots/` — 4 real renders of the game in a browser (cover first)
- `main.ts` — the entry program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `serve.ts` — a tiny static server for local playtests (`node serve.ts`, then http://localhost:8080)

## v2 — what changed after round 1

Round 1 placed the game 2903rd of 4,221: the field was full of sunset
top-down racers that looked alike, and our cover pulled so far back that the
cars were dots. v2 makes the game read at a glance instead of blending in:

- **HUD as one dark band across the top** — LAP, position, race time, best
  lap and the track name in a single frame — plus a big speed pill with a
  speed bar at the bottom right.
- **Each track is its own place:** Sirkuit Senja is a beach (sand, a
  turquoise sea, palms, umbrellas); Pasar Malam is a night market (dark
  streets, glowing paper lanterns, food kiosks); Bukit Angin is a mountain
  (dark pines, grey rocks, wind streaks in the air). A warm sunset wash
  ties the three together.
- **Cars told apart by silhouette:** the Elang is long with a wide spoiler,
  the Kancil short and upright, the Komodo between them — not just by paint.
- **Speed you can see:** speed lines start earlier and run longer and
  brighter, drift smoke is bigger and thicker, skid marks last 8 seconds,
  the camera rattles while drifting flat out and jolts when the lights go
  out. The countdown now has three start lights that turn green at GO!
- **Cover restaged:** the camera stays close on the start straight as the
  player crosses into lap 2 — checkered line, big cars, rivals bunched,
  drift smoke and fresh skid marks, LAP 2/3 and the speed readout in frame.
