// The race itself: screens, the countdown, laps, positions, the finish and
// the results. One world holds the track, the six cars, the timers and the
// camera; the renderer only paints what is here, and main.js only steps it.
import {
  BEST_KEY_PREFIX, CARS, FIELD_SIZE, LAPS, RIVALS, SLIP_GAP_MAX, SLIP_GAP_MIN, SLIP_LANE_HALF, STEP, TRACKS, VIEW,
} from './config.js';
import { buildTrack } from './track.js';
import { collideCars, createCar, placeOnGrid, stepCar } from './car.js';
import { driveAi } from './ai.js';
import {
  addShake, createParticles, spawnDust, spawnFlame, spawnSmoke, spawnSparks, stepParticles, addSkid,
} from './particles.js';
import {
  SCREEN_COUNTDOWN, SCREEN_PAUSED, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE,
} from './render.js';

/** Seconds of countdown before the lights go out. */
const COUNTDOWN_SECONDS = 3.6;

/** Seconds after the player finishes before the results screen opens. */
const RESULTS_DELAY = 1.6;

/** The camera's zoom while racing, and while framing the whole track. */
const RACE_ZOOM = 0.85;
const COUNTDOWN_ZOOM = 1.0;

export function createWorld() {
  const state = {
    screen: SCREEN_TITLE,
    tracks: TRACKS,
    carDefs: CARS,
    selection: { carIndex: 0, trackIndex: 0 },
    track: null,
    trackDef: TRACKS[0],
    cars: [],
    player: null,
    raceTime: 0,
    countdownT: 0,
    countdownText: '3',
    countdownBeeped: -1,
    message: '',
    messageUntil: 0,
    bestLap: 0,
    bestRace: 0,
    playerBestLap: 0,
    results: [],
    resultsAt: 0,
    // v4 counters, read by the playtest handle: drift boosts the player
    // fired, and seconds the player spent in a slipstream.
    driftBoosts: 0,
    slipstreamTime: 0,
    camera: { x: 2100, y: 1600, zoom: 0.3, mode: 'overview' },
    particles: createParticles(),
    muted: false,
    audio: null,
    // Click targets, filled in by the renderer each frame it draws them.
    carCards: [],
    trackCards: [],
    startButton: null,
    restartButton: null,
  };
  loadTrack(state, 0);
  return state;
}

/** Switch the world to a track: rebuild the track and re-grid the cars. */
export function loadTrack(state, trackIndex) {
  state.selection.trackIndex = trackIndex;
  state.trackDef = TRACKS[trackIndex];
  state.track = buildTrack(state.trackDef);
  state.bestLap = readBest(state.trackDef.id, 'lap');
  state.bestRace = readBest(state.trackDef.id, 'race');
  gridCars(state);
  frameOverview(state);
}

/** Put the six cars on the grid for the current track and car choice. The
 * player starts at the back of the grid (slot 5, 6th) and fights through
 * the field; grid order is the starting position until the race sorts it. */
export function gridCars(state) {
  const playerDef = CARS[state.selection.carIndex];
  const cars = [createCar(playerDef, 'Raka', true, 1)];
  const rivalNumbers = ['22', '13', '47', '55', '91'];
  RIVALS.forEach((rival, i) => {
    const def = CARS.find((c) => c.id === rival.carId);
    const car = createCar(def, rival.name, false, rival.skill);
    car.number = rivalNumbers[i];
    cars.push(car);
  });
  cars.forEach((car, i) => {
    const slot = car.isPlayer ? FIELD_SIZE - 1 : i - 1;
    placeOnGrid(car, state.track, slot);
    car.position = slot + 1;
  });
  state.cars = cars;
  state.player = cars[0];
}

/** Frame the whole track in the camera (title screen and cover shot). */
export function frameOverview(state) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of state.track.points) {
    if (p[0] < minX) minX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] > maxY) maxY = p[1];
  }
  const m = 260;
  minX -= m;
  minY -= m;
  maxX += m;
  maxY += m;
  state.camera.x = (minX + maxX) / 2;
  state.camera.y = (minY + maxY) / 2;
  state.camera.zoom = Math.min(VIEW.width / (maxX - minX), VIEW.height / (maxY - minY)) * 0.98;
  state.camera.mode = 'overview';
}

/** Start the race: fresh grid, fresh timers, lights counting down. */
export function startRace(state) {
  loadTrack(state, state.selection.trackIndex);
  state.raceTime = 0;
  state.countdownT = COUNTDOWN_SECONDS;
  state.countdownText = '3';
  state.countdownBeeped = -1;
  state.message = '';
  state.messageUntil = 0;
  state.playerBestLap = 0;
  state.results = [];
  state.resultsAt = 0;
  state.driftBoosts = 0;
  state.slipstreamTime = 0;
  state.screen = SCREEN_COUNTDOWN;
  state.camera.mode = 'countdown';
  state.camera.zoom = COUNTDOWN_ZOOM;
  state.camera.x = state.player.x;
  state.camera.y = state.player.y;
}

/** Back to the title screen, keeping the player's car and track choice. */
export function backToTitle(state) {
  state.screen = SCREEN_TITLE;
  gridCars(state);
  frameOverview(state);
}

/** Pause or resume the race. */
export function togglePause(state) {
  if (state.screen === SCREEN_RACE) state.screen = SCREEN_PAUSED;
  else if (state.screen === SCREEN_PAUSED) state.screen = SCREEN_RACE;
}

function showMessage(state, text, seconds) {
  state.message = text;
  state.messageUntil = state.raceTime + seconds;
}

/** A lap time in seconds for the player, or 0 when there is none yet. */
function readBest(trackId, kind) {
  try {
    const value = Number.parseFloat(window.localStorage.getItem(`${BEST_KEY_PREFIX}${trackId}.${kind}`) || '0');
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function saveBest(trackId, kind, value) {
  try {
    window.localStorage.setItem(`${BEST_KEY_PREFIX}${trackId}.${kind}`, String(value));
  } catch {
    // Storage can be off: the best time then lasts this visit only.
  }
}

/** Rank the field: finished cars by finish time, the rest by distance. */
function updatePositions(state) {
  const sorted = [...state.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.dist - a.dist;
  });
  sorted.forEach((car, i) => {
    car.position = i + 1;
  });
}

/**
 * Record the lap the car just completed (`completedLap` is 1-based). The last
 * lap finishes the race for that car; the lap before it is the final lap.
 */
function recordLap(state, car, completedLap) {
  const lapTime = state.raceTime - car.lapStart;
  // A lap under 5 s is a timing glitch, never a lap: reset the clock and
  // don't record it, so a bogus split can never become the best lap.
  if (lapTime < 5) {
    car.lapStart = state.raceTime;
    return;
  }
  car.lapTimes.push(lapTime);
  car.lapStart = state.raceTime;
  if (!car.isPlayer) return;
  state.playerBestLap = state.playerBestLap === 0 ? lapTime : Math.min(state.playerBestLap, lapTime);
  if (completedLap === LAPS) {
    car.finished = true;
    car.finishTime = state.raceTime;
    if (lapTime < state.bestLap || state.bestLap === 0) {
      state.bestLap = lapTime;
      saveBest(state.trackDef.id, 'lap', lapTime);
    }
    if (state.raceTime < state.bestRace || state.bestRace === 0) {
      state.bestRace = state.raceTime;
      saveBest(state.trackDef.id, 'race', state.raceTime);
    }
  } else if (completedLap === LAPS - 1) {
    showMessage(state, 'FINAL LAP', 2.5);
  }
}

/** The results table: every car, by finish time, unfinished cars estimated. */
function buildResults(state) {
  const rows = state.cars.map((car) => {
    let time = car.finishTime;
    if (!car.finished) {
      // Estimate from the distance left at a typical race pace.
      const remaining = Math.max(0, LAPS * state.track.length - car.dist);
      time = state.raceTime + remaining / 520;
    }
    const bestLap = car.lapTimes.length ? Math.min(...car.lapTimes) : 0;
    return { name: car.name, carName: car.def.name, time, bestLap, isPlayer: car.isPlayer };
  });
  rows.sort((a, b) => a.time - b.time);
  state.results = rows;
}

/**
 * One fixed step of the world. `input` is the player's { throttle, brake,
 * steer, drift, nitro }; the AI drives itself. Called 60 times a second by main.js.
 */
export function stepWorld(state, input, dt = STEP) {
  if (state.screen === SCREEN_COUNTDOWN) {
    state.countdownT -= dt;
    // 3.0 s of counting (3, 2, 1) then 0.6 s of GO!
    const shown = state.countdownT <= 0.6 ? 0 : Math.ceil(state.countdownT - 0.6);
    state.countdownText = shown === 0 ? 'GO!' : String(shown);
    if (state.countdownBeeped !== shown && state.audio) {
      state.audio.countdownBeep(shown === 0);
      state.countdownBeeped = shown;
    }
    // The camera settles on the player while the lights count down.
    state.camera.x += (state.player.x - state.camera.x) * Math.min(1, dt * 4);
    state.camera.y += (state.player.y - state.camera.y) * Math.min(1, dt * 4);
    if (state.countdownT <= 0) {
      state.screen = SCREEN_RACE;
      state.raceTime = 0;
      for (const car of state.cars) car.lapStart = 0;
      // The lights go out with a jolt: the start should feel like a start.
      addShake(state.particles, 4, 0.3);
    }
    return;
  }
  if (state.screen !== SCREEN_RACE) return;

  state.raceTime += dt;
  if (state.message && state.raceTime > state.messageUntil) state.message = '';

  const playerDist = state.player.dist;
  // Slipstream, v4: for every car, check whether a rival sits directly
  // ahead in its wake — 30–260 px up the road, in the same lane. The flag
  // is read by stepCar for the speed bonus and by the HUD for the pill.
  for (const car of state.cars) updateSlipstream(car, state.cars);
  for (const car of state.cars) {
    if (car.finished) continue;
    const drive = car.isPlayer ? input : driveAi(car, state.track, state.cars, playerDist);
    const prevLap = car.lap;
    stepCar(car, drive, state.track, dt);
    car.lap = Math.floor(car.dist / state.track.length) + 1;
    if (car.lap > prevLap) recordLap(state, car, car.lap - 1);
    // A drift boost the player just fired gets its own announcement and a
    // count for the playtest handle.
    if (car.isPlayer && car.driftBoosted) {
      state.driftBoosts += 1;
      showMessage(state, 'DRIFT BOOST!', 1.2);
    }
    if (car.isPlayer && car.slipstreaming) state.slipstreamTime += dt;
    emitCarEffects(state, car);
  }
  // Car-to-car contact.
  for (let i = 0; i < state.cars.length; i += 1) {
    for (let j = i + 1; j < state.cars.length; j += 1) {
      if (collideCars(state.cars[i], state.cars[j]) && (state.cars[i].isPlayer || state.cars[j].isPlayer)) {
        addShake(state.particles, 5, 0.25);
      }
    }
  }
  updatePositions(state);
  stepParticles(state.particles, dt);
  // Drifting flat out rattles the camera: speed you can feel, not just see.
  if (state.player.drifting && Math.abs(state.player.speed) > 300) {
    addShake(state.particles, 2.5, 0.15);
  }
  // A live nitro burst kicks the camera wider and rattles it: the burst
  // should feel like a burst, not a number going up.
  if (state.player.boosting) {
    addShake(state.particles, 2, 0.12);
  }

  // The camera chases the player with a little look-ahead, and zooms out a
  // touch at full speed so the road ahead stays visible — further still
  // while a nitro burst is live, so the extra speed has somewhere to go.
  const player = state.player;
  const look = 0.22;
  const tx = player.x + Math.cos(player.angle) * player.speed * look;
  const ty = player.y + Math.sin(player.angle) * player.speed * look;
  state.camera.x += (tx - state.camera.x) * Math.min(1, dt * 5);
  state.camera.y += (ty - state.camera.y) * Math.min(1, dt * 5);
  const targetZoom = RACE_ZOOM - Math.min(0.1, Math.abs(player.speed) / 6400) - (player.boosting ? 0.06 : 0);
  state.camera.zoom += (targetZoom - state.camera.zoom) * Math.min(1, dt * 2);
  state.camera.mode = 'race';

  if (state.audio) {
    state.audio.update(player.speed, player.def.topSpeed, player.drifting, player.offTrack, true);
  }

  // The player finished: a moment to see FINISH!, then the results.
  if (player.finished && !state.resultsAt) {
    showMessage(state, 'FINISH!', 10);
    if (state.audio) state.audio.fanfare();
    state.resultsAt = state.raceTime + RESULTS_DELAY;
  }
  if (state.resultsAt && state.raceTime >= state.resultsAt) {
    buildResults(state);
    state.resultsAt = 0;
    state.screen = SCREEN_RESULTS;
  }
}

/** Slipstream, v4: `car` sits in another car's wake when a rival is 30–260
 * px directly ahead — forward along the car's nose, in the same lane. A
 * finished car leaves no wake, and a car does not draft itself. */
function updateSlipstream(car, cars) {
  car.slipstreaming = false;
  if (car.finished) return;
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  for (const other of cars) {
    if (other === car || other.finished) continue;
    const gap = other.dist - car.dist;
    if (gap < SLIP_GAP_MIN || gap > SLIP_GAP_MAX) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const forward = dx * fx + dy * fy;
    const lateral = Math.abs(-dx * fy + dy * fx);
    if (forward > SLIP_GAP_MIN && forward < SLIP_GAP_MAX && lateral < SLIP_LANE_HALF) {
      car.slipstreaming = true;
      return;
    }
  }
}

/** Smoke, dust, sparks, skid marks and nitro flames for one car this step. */
function emitCarEffects(state, car) {
  const rearX = car.x - Math.cos(car.angle) * 20;
  const rearY = car.y - Math.sin(car.angle) * 20;
  const px = Math.cos(car.angle + Math.PI / 2);
  const py = Math.sin(car.angle + Math.PI / 2);
  if (car.boosting) {
    // Flames from the tailpipe, every step of the burst — the burst must
    // read in a still frame as well as in motion.
    spawnFlame(state.particles, rearX, rearY, car.angle, 3);
  }
  if (car.drifting) {
    spawnSmoke(state.particles, rearX + px * 12, rearY + py * 12, 3);
    spawnSmoke(state.particles, rearX - px * 12, rearY - py * 12, 3);
    if (car.prevX !== undefined) {
      addSkid(state.particles, car.prevX + px * 12, car.prevY + py * 12, rearX + px * 12, rearY + py * 12);
      addSkid(state.particles, car.prevX - px * 12, car.prevY - py * 12, rearX - px * 12, rearY - py * 12);
    }
  }
  if (car.offTrack && Math.abs(car.speed) > 120) {
    spawnDust(state.particles, rearX, rearY, 2);
    if (car.isPlayer) addShake(state.particles, 2, 0.2);
  }
  if (car.scraping) {
    spawnSparks(state.particles, car.x + Math.cos(car.angle) * 20, car.y + Math.sin(car.angle) * 20, 3);
    if (car.isPlayer) addShake(state.particles, 4, 0.2);
  }
  car.prevX = rearX;
  car.prevY = rearY;
}
