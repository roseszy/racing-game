// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// countdown, race, paused and results.
//
// ?seed=N fixes the race's random draws. ?shot=cover|start|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { STEP, TRACKS, VIEW } from './config.js';
import { pointAt } from './track.js';
import { createWorld, startRace, backToTitle, loadTrack, stepWorld, togglePause } from './world.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { attachClicks, createInput, handleAction, handleClick } from './input.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
void seed;

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const status = document.getElementById('status');
const state = createWorld();
const renderer = createRenderer(canvas);
const audio = createAudio();
state.audio = audio;

// ?track=<id> picks a track (title-screen clicks do the same); used by the
// screenshot scenes and playtests to stage each track.
const trackParam = params.get('track');
if (trackParam) {
  const trackIndex = TRACKS.findIndex((t) => t.id === trackParam);
  if (trackIndex >= 0) loadTrack(state, trackIndex);
}

const fns = { startRace, backToTitle, loadTrack, togglePause };
const input = createInput((action, value) => {
  audio.init();
  handleAction(state, action, value, fns);
});
attachClicks(canvas, (x, y) => {
  audio.init();
  handleClick(state, x, y, fns);
});

// A small handle for playtests: the live race state, read by automation.
function exposeDebug() {
  const player = state.player;
  window.__race = {
    screen: state.screen,
    lap: player ? player.lap : 0,
    position: player ? player.position : 0,
    speedKmh: player ? Math.round((Math.abs(player.speed) / 640) * 320) : 0,
    raceTime: state.raceTime,
    dist: player ? Math.round(player.dist) : 0,
    trackLength: state.track ? Math.round(state.track.length) : 0,
    finished: player ? player.finished : false,
    results: state.results.length,
    bestLap: state.bestLap,
    track: state.trackDef.id,
    car: state.cars[0] ? state.cars[0].def.id : '',
    // Steering aid for keyboard playtests: the player's heading and the
    // heading toward a point ahead on the road, the way the AI aims.
    angle: player ? player.angle : 0,
    trackAngle: player && state.track ? pointAt(state.track, player.progress).angle : 0,
    targetAngle:
      player && state.track
        ? Math.atan2(
            pointAt(state.track, player.progress + 150 + Math.abs(player.speed) * 0.42).y - player.y,
            pointAt(state.track, player.progress + 150 + Math.abs(player.speed) * 0.42).x - player.x,
          )
        : 0,
    offTrack: player ? player.offTrack : false,
    lapTimes: player ? player.lapTimes : [],
    nitroCharges: player ? player.nitroCharges : 0,
    boosting: player ? player.boosting : false,
    nitroActive: player ? Math.max(0, player.nitroActive) : 0,
    // v4, for playtests: slipstream and drift-boost state, plus the race
    // counters and whether this track runs in the rain.
    slipstreaming: player ? player.slipstreaming : false,
    driftCharge: player ? player.driftCharge : 0,
    driftBoost: player ? Math.max(0, player.driftBoost) : 0,
    driftBoosts: state.driftBoosts,
    slipstreamTime: Math.round(state.slipstreamTime * 10) / 10,
    rain: state.trackDef.weather === 'rain',
  };
}

function runShot(name) {
  const scene = stageShot(name, state);
  void scene;
  let painted = 0;
  function paint() {
    renderer.draw(state);
    exposeDebug();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      stepWorld(state, input.drive, STEP);
      accumulator -= STEP;
    }
    renderer.draw(state);
    exposeDebug();
    // Announce the screen for screen readers, sparingly.
    const label = `${state.screen} lap ${state.player.lap} position ${state.player.position}`;
    if (status.textContent !== label) status.textContent = label;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
