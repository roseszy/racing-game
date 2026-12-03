[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/roseszy/racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/roseszy/racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Senja Grand Prix — Raka's Last Lap

An original racing game for the [make.fun "Make the best racing game" bounty](https://make.fun/bounty/best-racing-game-20261202-2000).

**The story:** Raka, a young mechanic from the coastal town of Karang Senja, has one sunset to win the Golden Piston trophy and save his late father's garage from the bank. Three laps stand between Raka and the sunset — the finish line is the deadline.

**How to play:** pick a car and a track on the title screen (click, or keys 1/2/3 for cars and 7/8/9 for tracks), then drive with ↑/WASD. ↑ gas, ↓ brake/reverse, ←/→ steer, Space handbrake-drifts through the corners, Shift fires a nitro boost (3 charges a race — save them for the straights). P pauses, M mutes, R restarts instantly. First across the line after 3 laps wins.

**Systems inside:** 3 cars with genuinely different handling (Komodo GT balanced, Elang S fastest on the straights, Kancil R quickest out of corners); 3 tracks with different shapes and demands (Senja Circuit's beach straight and hairpin, Pasar Malam Oval's chicane, Bukit Angin's endless twist); 5 AI rivals with skill levels and gentle rubber-banding so the field stays close for a whole race; lap timing with best lap and best race saved in localStorage; drift with tyre smoke and skid marks, off-road dust, wall sparks, screen shake and speed lines; synthesised WebAudio engine, skid, countdown and fanfare sounds plus a driving bassline loop; 3-2-1-GO countdown start, pause/mute/instant restart; live positions, lap counter, speed readout, a minimap, a live standings tower with gaps, and nitro boost with exhaust flames.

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

## v3 — what changed after round 2

Round 2 placed the game 501st of 5,516 (score 589,293), up 2,402 places
from round 1 — but still 451 places outside the top 50, and the neighbours
(500th at 589,614, 502nd at 589,261) are sunset top-down racers that look
like ours and are polished to v2 as well. Another coat of polish would not
move the needle, so v3 adds systems a judge sees in the first seconds:

- **Nitro boost:** Shift fires a burst (3 charges a race, 1.8 s each,
  +35% top speed) with exhaust flames, stronger speed lines and a camera
  kick; the AI rivals burn theirs on the straights when behind, so a
  rival's exhaust sometimes flares in the mirror. The HUD shows the
  charges as flame pips in a panel bottom left, glowing while a burst
  is live.
- **Live standings tower:** the whole field on the left of the screen —
  position, driver, car colour and gap to the leader, updating live, the
  player's row highlighted — so a race's story reads mid-corner, not only
  on the results table.
- **Tracks pushed further apart:** Pasar Malam is a real neon night now
  (bigger lantern glow pools, glowing neon signs instead of plain sponsor
  boards); Bukit Angin has drifting mountain fog, longer wind streaks
  and a denser pine forest.
- **Cover and play shots restaged:** both now freeze with a live nitro
  burst — flames at the tailpipe, two charges left on the panel — so the
  new system reads in the hero frame too.
