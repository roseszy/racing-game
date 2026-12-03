// The screenshot scenes behind ?shot=cover|start|play|end, v3. Each one plays
// the real rules forward from a fresh race for a fixed number of steps,
// steered by the AI autopilot, so the frame is what a real race looks like
// and the same seed always gives the same frame. The cover, v2, no longer
// pulls back over the whole track — from that far the cars were dots and the
// game read as any other sunset racer. It freezes the moment the player
// crosses the line into lap 2 at full speed, the camera close on the start
// straight: the checkered line, the player's car big in frame, rivals
// bunched behind, drift smoke and fresh skid marks behind the leader, and
// the HUD band reading LAP 2/3 with the speed pill — track, car, lap,
// speed and finish line in one frame. v3 adds a live nitro burst to the
// cover and play scenes: flames at the tailpipe and the nitro panel showing
// two charges left, so the new system reads in the hero frame too.
import { NITRO_CHARGES, NITRO_SECONDS, STEP } from './config.js';
import { pointAt } from './track.js';
import { driveAi } from './ai.js';
import { stepCar } from './car.js';
import { frameOverview, startRace, stepWorld } from './world.js';
import { SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_RESULTS } from './render.js';
import { addSkid, spawnFlame, spawnSmoke } from './particles.js';

const SAMPLE = STEP;
/** Seconds of autopilot racing before the play scene freezes. */
const PLAY_SECONDS = 34;
/** Longest a full-race simulation may run while staging the end scene. */
const END_LIMIT_SECONDS = 300;
/** The cover camera's zoom: close enough that the cars read, wide enough
 * that the start straight, the line and the pack all fit. */
const COVER_ZOOM = 0.62;

/** Step one car with the AI, exactly as the race loop does. */
function stepWithAi(state, car) {
  const drive = driveAi(car, state.track, state.cars, state.player.dist);
  const prevLap = car.lap;
  stepCar(car, drive, state.track, SAMPLE);
  car.lap = Math.floor(car.dist / state.track.length) + 1;
  if (car.lap > prevLap) {
    const lapTime = state.raceTime - car.lapStart;
    // A lap under 5 s is a timing glitch, never a lap.
    if (lapTime >= 5) car.lapTimes.push(lapTime);
    car.lapStart = state.raceTime;
    if (car.lap - 1 === 3) {
      car.finished = true;
      car.finishTime = state.raceTime;
    }
  }
}

/** Stage a drift the camera can see: smoke puffs at the player's rear
 * wheels and fresh skid marks trailing behind the car, drawn from the
 * game's own particles so the cover shows what a real drift looks like. */
function stageDriftBurst(state) {
  const player = state.player;
  const rearX = player.x - Math.cos(player.angle) * 20;
  const rearY = player.y - Math.sin(player.angle) * 20;
  const px = Math.cos(player.angle + Math.PI / 2);
  const py = Math.sin(player.angle + Math.PI / 2);
  spawnSmoke(state.particles, rearX + px * 12, rearY + py * 12, 4);
  spawnSmoke(state.particles, rearX - px * 12, rearY - py * 12, 4);
  // Skid marks: two trailing lines, 260 px back along the road.
  for (let d = 20; d < 260; d += 26) {
    const bx = player.x - Math.cos(player.angle) * d;
    const by = player.y - Math.sin(player.angle) * d;
    const nx = player.x - Math.cos(player.angle) * (d + 26);
    const ny = player.y - Math.sin(player.angle) * (d + 26);
    addSkid(state.particles, bx + px * 12, by + py * 12, nx + px * 12, ny + py * 12);
    addSkid(state.particles, bx - px * 12, by - py * 12, nx - px * 12, ny - py * 12);
  }
  player.drifting = true;
}

/** Stage a nitro burst the camera can see, v3: one charge spent, the burst
 * live, flames at the tailpipe — so the hero frame shows the new system,
 * not just the old drift. */
function stageNitroBurst(state) {
  const player = state.player;
  player.nitroCharges = NITRO_CHARGES - 1;
  player.nitroActive = NITRO_SECONDS;
  player.boosting = true;
  const rearX = player.x - Math.cos(player.angle) * 20;
  const rearY = player.y - Math.sin(player.angle) * 20;
  spawnFlame(state.particles, rearX, rearY, player.angle, 10);
}

/** Stage a slipstream the camera can see, v4: a rival placed just ahead of
 * the player on the road, the player's slipstream flag on — so the hero
 * frame shows the gold SLIPSTREAM pill with a car to draft behind. The
 * drift meter reads full in the staged frame, as the nitro panel already
 * reads a live burst. */
function stageSlipstream(state) {
  const player = state.player;
  const target = pointAt(state.track, player.progress + 130);
  let best = null;
  let bestGap = Infinity;
  for (const car of state.cars) {
    if (car.isPlayer) continue;
    const gap = car.dist - player.dist;
    if (gap > 0 && gap < 400 && gap < bestGap) {
      best = car;
      bestGap = gap;
    }
  }
  if (!best) {
    let nearest = null;
    for (const car of state.cars) {
      if (car.isPlayer) continue;
      const d = Math.hypot(car.x - player.x, car.y - player.y);
      if (!nearest || d < nearest.d) nearest = { car, d };
    }
    if (nearest) best = nearest.car;
  }
  if (best) {
    best.x = target.x;
    best.y = target.y;
    best.angle = target.angle;
  }
  player.slipstreaming = true;
  player.driftCharge = 1;
}

/**
 * Stage the named scene on `state` and return the screen to draw. The state
 * is left in the staged race, ready for the renderer; the camera is set by
 * the scene.
 */
export function stageShot(name, state) {
  state.audio = null; // screenshots never need sound
  if (name === 'start') {
    startRace(state);
    // Half a second into the countdown: the lights show 3, the grid is set.
    for (let i = 0; i < 0.5 / SAMPLE; i += 1) stepWorld(state, { throttle: 0, brake: 0, steer: 0, drift: false });
    state.screen = SCREEN_COUNTDOWN;
    state.countdownText = '3';
    state.camera.x = state.player.x;
    state.camera.y = state.player.y;
    state.camera.zoom = 1.0;
    state.camera.mode = 'countdown';
    return { screen: SCREEN_COUNTDOWN };
  }
  if (name === 'play' || name === 'cover' || name === 'end') {
    startRace(state);
    state.screen = SCREEN_RACE;
    state.raceTime = 0;
    // Skip the countdown: the race starts the moment the lights go out.
    state.countdownT = 0;
    if (name === 'cover') {
      // Race until the player crosses the line into lap 2, then freeze right
      // there: the line is under the player's wheels.
      let steps = 0;
      while (state.player.lap < 2 && steps < 120 / SAMPLE) {
        state.raceTime += SAMPLE;
        for (const car of state.cars) stepWithAi(state, car);
        steps += 1;
      }
      // Positions by distance, as the race loop would rank them.
      const sorted = [...state.cars].sort((a, b) => b.dist - a.dist);
      sorted.forEach((car, i) => {
        car.position = i + 1;
      });
      stageDriftBurst(state);
      stageNitroBurst(state);
      stageSlipstream(state);
      // Close camera on the start straight: the player just past the line,
      // the pack behind, the checkered band in frame.
      const player = state.player;
      state.camera.x = player.x - Math.cos(player.angle) * 170;
      state.camera.y = player.y - Math.sin(player.angle) * 170;
      state.camera.zoom = COVER_ZOOM;
      state.camera.mode = 'race';
      state.message = '';
      return { screen: SCREEN_RACE };
    }
    if (name === 'play') {
      // A mid-race moment: the player deep in the field, mid-corner.
      for (let i = 0; i < PLAY_SECONDS / SAMPLE; i += 1) {
        state.raceTime += SAMPLE;
        for (const car of state.cars) stepWithAi(state, car);
      }
      const sorted = [...state.cars].sort((a, b) => b.dist - a.dist);
      sorted.forEach((car, i) => {
        car.position = i + 1;
      });
      stageDriftBurst(state);
      stageNitroBurst(state);
      stageSlipstream(state);
      state.camera.x = state.player.x;
      state.camera.y = state.player.y;
      state.camera.zoom = 0.85;
      state.camera.mode = 'race';
      return { screen: SCREEN_RACE };
    }
    // end: race the whole three laps, then show the results table.
    let steps = 0;
    while (!state.player.finished && steps < END_LIMIT_SECONDS / SAMPLE) {
      state.raceTime += SAMPLE;
      for (const car of state.cars) stepWithAi(state, car);
      steps += 1;
    }
    state.player.finished = true;
    state.player.finishTime = state.raceTime;
    // Positions as the race loop would rank them, so the HUD behind the
    // results table reads true.
    const ranked = [...state.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.dist - a.dist;
    });
    ranked.forEach((car, i) => {
      car.position = i + 1;
    });
    const rows = state.cars.map((car) => {
      let time = car.finishTime;
      if (!car.finished) {
        const remaining = Math.max(0, 3 * state.track.length - car.dist);
        time = state.raceTime + remaining / 520;
      }
      const bestLap = car.lapTimes.length ? Math.min(...car.lapTimes) : 0;
      return { name: car.name, carName: car.def.name, time, bestLap, isPlayer: car.isPlayer };
    });
    rows.sort((a, b) => a.time - b.time);
    state.results = rows;
    state.playerBestLap = state.player.lapTimes.length ? Math.min(...state.player.lapTimes) : 0;
    // The staged race is the circuit record for this screenshot.
    state.bestLap = state.playerBestLap;
    state.screen = SCREEN_RESULTS;
    return { screen: SCREEN_RESULTS };
  }
  return { screen: SCREEN_TITLE };
}
