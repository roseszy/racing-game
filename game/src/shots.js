// The screenshot scenes behind ?shot=cover|start|play|end. Each one plays the
// real rules forward from a fresh race for a fixed number of steps, steered by
// the AI autopilot, so the frame is what a real race looks like and the same
// seed always gives the same frame. The cover freezes the moment the player
// crosses the line into lap 2 at full speed, framed from above so the whole
// track, the finish line, the lap counter and the speed readout are in one frame.
import { STEP } from './config.js';
import { driveAi } from './ai.js';
import { stepCar } from './car.js';
import { frameOverview, startRace, stepWorld } from './world.js';
import { SCREEN_COUNTDOWN, SCREEN_RACE, SCREEN_RESULTS } from './render.js';

const SAMPLE = STEP;
/** Seconds of autopilot racing before the play scene freezes. */
const PLAY_SECONDS = 34;
/** Longest a full-race simulation may run while staging the end scene. */
const END_LIMIT_SECONDS = 300;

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
      // Race until the player crosses the line into lap 2, then freeze with
      // the camera pulled back over the whole track.
      let steps = 0;
      while (state.player.lap < 2 && steps < 120 / SAMPLE) {
        state.raceTime += SAMPLE;
        for (const car of state.cars) stepWithAi(state, car);
        steps += 1;
      }
      frameOverview(state);
      // Positions by distance, as the race loop would rank them.
      const sorted = [...state.cars].sort((a, b) => b.dist - a.dist);
      sorted.forEach((car, i) => {
        car.position = i + 1;
      });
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
