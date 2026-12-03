// Car physics: one arcade model for the player and the AI alike. A car has a
// heading, a forward speed and a lateral (slide) speed; steering turns the
// heading, grip bleeds the slide away, and the handbrake trades grip for drift.
// Off the asphalt the car drags and rattles; past the runoff the wall pushes back.
import { HALF_WIDTH, NITRO_ACCEL_MULT, NITRO_CHARGES, NITRO_COOLDOWN, NITRO_MIN_SPEED, NITRO_SECONDS, NITRO_TOP_MULT, RUNOFF, DRIFT_BOOST_ACCEL_MULT, DRIFT_BOOST_MIN, DRIFT_BOOST_SECONDS, DRIFT_BOOST_TOP_MULT, DRIFT_CHARGE_SECONDS, RAIN_GRIP_MULT, SLIP_ACCEL_MULT, SLIP_TOP_MULT } from './config.js';
import { progressAt, shortAngle } from './track.js';

/** A car's body is a circle of this radius for collisions and wall checks. */
export const CAR_RADIUS = 24;

/** Length and width the renderer draws, in world pixels. */
export const CAR_LENGTH = 52;
export const CAR_WIDTH = 28;

/**
 * Make a car on the grid: `carDef` is one of CARS, `name` the driver,
 * `isPlayer` whether a human drives it, `skill` (0..1) how well the AI drives.
 */
export function createCar(carDef, name, isPlayer, skill = 1) {
  return {
    def: carDef,
    name,
    // Every driver carries their own race number, even when two drivers
    // share a car model: two #07s on track would be unreadable.
    number: carDef.number,
    isPlayer,
    skill,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    slide: 0,
    steer: 0,
    // Race bookkeeping, kept by world.js.
    progress: 0,
    dist: 0,
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    finished: false,
    finishTime: 0,
    position: 0,
    // Nitro boost, v3: charges, the active burst's remaining seconds, the
    // cooldown before the next burst may fire, and the flag the renderer
    // and audio read while a burst is live.
    nitroCharges: NITRO_CHARGES,
    nitroActive: 0,
    nitroCooldown: 0,
    boosting: false,
    // Drift boost, v4: the charge built while drifting, the burst's
    // remaining seconds once it fires, and the one-step flag the world
    // reads to announce it. Slipstream, v4: set by the world each step
    // when the car sits in a rival's wake.
    driftCharge: 0,
    driftBoost: 0,
    driftBoosted: false,
    wasDrifting: false,
    slipstreaming: false,
    // Per-step flags the renderer and audio read.
    drifting: false,
    offTrack: false,
    scraping: false,
    hint: 0,
  };
}

/** Put a car on the starting grid: two columns, staggered, behind the line. */
export function placeOnGrid(car, track, slot) {
  const col = slot % 2;
  const row = Math.floor(slot / 2);
  const back = 60 + row * 95;
  const side = (col === 0 ? -1 : 1) * 34;
  const at = track.start;
  const nx = Math.cos(at[2] + Math.PI / 2);
  const ny = Math.sin(at[2] + Math.PI / 2);
  car.x = at[0] - Math.cos(at[2]) * back + nx * side;
  car.y = at[1] - Math.sin(at[2]) * back + ny * side;
  car.angle = at[2];
  car.speed = 0;
  car.slide = 0;
  car.steer = 0;
  // The grid sits behind the line, so the car's true progress is near the end
  // of the lap: seed it from the track, or the first step would read a lap
  // the car never drove and record a two-frame "best lap".
  const near = progressAt(track, car.x, car.y, 0);
  car.progress = near.progress;
  car.hint = near.index;
  car.dist = 0;
  car.lap = 1;
  car.lapStart = 0;
  car.lapTimes = [];
  car.finished = false;
  car.finishTime = 0;
  car.nitroCharges = NITRO_CHARGES;
  car.nitroActive = 0;
  car.nitroCooldown = 0;
  car.boosting = false;
  car.driftCharge = 0;
  car.driftBoost = 0;
  car.driftBoosted = false;
  car.wasDrifting = false;
  car.slipstreaming = false;
  car.hint = near.index;
}

/**
 * Advance one car a fixed step. `input` is { throttle, brake, steer, drift,
 * nitro } with throttle/brake in [0, 1] and steer in [-1, 1]. Returns
 * nothing; the car's flags (drifting, offTrack, scraping, boosting) are set
 * for the frame.
 */
export function stepCar(car, input, track, dt) {
  const def = car.def;
  // Drift boost, v4: the one-step flag is set only on the step the burst
  // fires, so the world can announce it exactly once.
  car.driftBoosted = false;
  // Nitro, v3: fire on request while a charge and the cooldown allow it, then
  // burn for NITRO_SECONDS at a higher top speed and harder acceleration.
  if (car.nitroCooldown > 0) car.nitroCooldown -= dt;
  if (car.nitroActive > 0) car.nitroActive -= dt;
  if (
    input.nitro && car.nitroCharges > 0 && car.nitroActive <= 0 && car.nitroCooldown <= 0
    && Math.abs(car.speed) > NITRO_MIN_SPEED
  ) {
    car.nitroCharges -= 1;
    car.nitroActive = NITRO_SECONDS;
    car.nitroCooldown = NITRO_COOLDOWN;
  }
  car.boosting = car.nitroActive > 0;
  // Top speed drops off the road; the wall is the last resort. A live burst
  // raises the ceiling — and when it ends, the car bleeds back down to it.
  // A drift-boost burst raises it too (the stronger of the two wins, they
  // never stack), and sitting in a rival's slipstream lifts it a little.
  const boostTop = car.boosting ? NITRO_TOP_MULT : car.driftBoost > 0 ? DRIFT_BOOST_TOP_MULT : 1;
  const boostAccel = car.boosting ? NITRO_ACCEL_MULT : car.driftBoost > 0 ? DRIFT_BOOST_ACCEL_MULT : 1;
  const slipTop = car.slipstreaming ? SLIP_TOP_MULT : 1;
  const slipAccel = car.slipstreaming ? SLIP_ACCEL_MULT : 1;
  const top = (car.offTrack ? def.topSpeed * 0.55 : def.topSpeed) * boostTop * slipTop;
  const accel = def.accel * boostAccel * slipAccel;
  if (input.throttle > 0) {
    car.speed += accel * input.throttle * dt * (car.speed < 0 ? 2.2 : 1);
  }
  if (input.brake > 0) {
    if (car.speed > 5) car.speed -= def.brake * input.brake * dt;
    else car.speed -= def.accel * 0.55 * input.brake * dt; // reverse
  }
  // Drag and rolling resistance, stronger off the road.
  const drag = car.offTrack ? 150 : 55;
  car.speed -= car.speed * (drag / def.topSpeed) * dt;
  if (car.speed > top) car.speed = Math.max(top, car.speed - def.brake * dt);
  if (car.speed < -190) car.speed = -190;
  if (Math.abs(car.speed) < 4 && input.throttle === 0 && input.brake === 0) car.speed = 0;

  // Steering: sharper when slow, calmer flat out; the handbrake sharpens it
  // and lets the tail step out. At full speed the car cannot turn tight
  // enough for the hairpin, so the fast line is to brake early, not to hold
  // the throttle down and hope.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 260);
  const highSpeedCalm = 1 - Math.min(0.7, Math.abs(car.speed) / def.topSpeed) * 0.7;
  const targetSteer = input.steer * (input.drift ? 1.25 : 1);
  car.steer += (targetSteer - car.steer) * Math.min(1, dt * 11);
  const turnRate = car.steer * def.steer * speedFactor * highSpeedCalm * (input.drift ? 1.35 : 1);
  car.angle += turnRate * dt * Math.sign(car.speed || 1);

  // Grip: the slide decays fast on tarmac, slowly while drifting, barely at all
  // off the road — which is why the runoff feels loose. Rain, v4, takes
  // another fifth of the grip on every surface: the wet mountain slides.
  const wet = track.def.weather === 'rain' ? RAIN_GRIP_MULT : 1;
  const grip = (input.drift ? def.grip * 0.45 : def.grip) * wet;
  car.slide *= Math.exp(-grip * dt);
  if (input.drift && Math.abs(car.speed) > 240) car.slide += car.steer * 260 * dt;
  car.drifting = input.drift && Math.abs(car.speed) > 240 && Math.abs(car.steer) > 0.25;
  // Drift boost, v4: while the tail is out, the meter charges — full in
  // DRIFT_CHARGE_SECONDS of drifting. Let go of the handbrake with at
  // least half a charge and it fires a burst; let go early and the charge
  // bleeds away. A live burst ticks down here, after the top speed above
  // has already read it.
  if (car.drifting) {
    car.driftCharge = Math.min(1, car.driftCharge + dt / DRIFT_CHARGE_SECONDS);
  } else if (car.wasDrifting) {
    if (car.driftCharge >= DRIFT_BOOST_MIN) {
      car.driftBoost = DRIFT_BOOST_SECONDS;
      car.driftBoosted = true;
    }
    car.driftCharge = 0;
  } else if (car.driftCharge > 0) {
    car.driftCharge = Math.max(0, car.driftCharge - dt * 0.5);
  }
  if (car.driftBoost > 0) car.driftBoost -= dt;
  car.wasDrifting = car.drifting;

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;
  car.x += (fx * car.speed + rx * car.slide) * dt;
  car.y += (fy * car.speed + ry * car.slide) * dt;

  // Where the car is on the track, and what the road does to it.
  const near = progressAt(track, car.x, car.y, car.hint);
  car.hint = near.index;
  car.offTrack = near.offTrack > 0;
  car.scraping = false;
  if (near.offTrack > RUNOFF) {
    // The wall: push back onto the runoff, scrub speed, throw sparks.
    const at = track.points[near.index];
    const dx = car.x - at[0];
    const dy = car.y - at[1];
    const d = Math.hypot(dx, dy) || 1;
    const want = HALF_WIDTH + RUNOFF - 2;
    car.x = at[0] + (dx / d) * want;
    car.y = at[1] + (dy / d) * want;
    car.speed *= 0.55;
    car.slide *= 0.4;
    car.scraping = true;
  }
  // Lap progress: the continuous distance along the track, wrapping at the line.
  let delta = near.progress - car.progress;
  if (delta < -track.length / 2) delta += track.length;
  if (delta > track.length / 2) delta -= track.length;
  // A car reversing over the line does not gain distance.
  if (delta < 0 && car.speed > -20) delta = Math.max(delta, -40 * dt);
  car.progress = near.progress;
  car.dist += delta;
}

/** Push two overlapping cars apart and trade a little speed between them. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = CAR_RADIUS * 2 - 4;
  if (d === 0 || d >= min) return false;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const exchange = (a.speed - b.speed) * 0.12;
  a.speed -= exchange;
  b.speed += exchange;
  a.scraping = true;
  b.scraping = true;
  return true;
}

/** Heading error, in radians, between the car's nose and a target point. */
export function angleTo(car, x, y) {
  return shortAngle(Math.atan2(y - car.y, x - car.x) - car.angle);
}
