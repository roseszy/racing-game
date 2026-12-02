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
