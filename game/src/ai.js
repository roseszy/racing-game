// The AI drivers — and the autopilot that stages the screenshot scenes.
// An AI driver aims at a point ahead on the centreline, brakes for corners it
// can see coming, and keeps a little distance from the car in front. The field
// stays close because every rival rubber-bands gently toward the player: a
// rival behind the player runs a touch faster, one ahead a touch slower, so a
// race is decided in the last lap, not the first corner.
import { curvatureAhead, pointAt, shortAngle } from './track.js';
import { angleTo } from './car.js';

/** How far ahead, in pixels, a driver aims at full speed. */
const LOOKAHEAD_BASE = 150;
const LOOKAHEAD_SPEED = 0.42;

/** Rubber-band strength: at most this much faster or slower than base pace. */
const RUBBER_BAND = 0.055;

/**
 * The input for one AI car this step: { throttle, brake, steer, drift, nitro }.
 * `playerDist` is the player's race distance, for the rubber band; pass null
 * for the screenshot autopilot, which races alone against its own pace.
 */
export function driveAi(car, track, cars, playerDist) {
  const def = car.def;
  const speed = Math.abs(car.speed);
  const lookahead = LOOKAHEAD_BASE + speed * LOOKAHEAD_SPEED;
  const target = pointAt(track, car.progress + lookahead);
  // Ease off the racing line in traffic: nudge toward the side with room.
  let tx = target.x;
  let ty = target.y;
  const ahead = nearestCarAhead(car, cars);
  if (ahead && ahead.gap < 130) {
    const side = ahead.side;
    const nx = Math.cos(target.angle + Math.PI / 2);
    const ny = Math.sin(target.angle + Math.PI / 2);
    tx += nx * side * 26;
    ty += ny * side * 26;
  }
  const headingError = angleTo(car, tx, ty);
  const steer = Math.max(-1, Math.min(1, headingError * 2.4));

  // Brake for the corner ahead: the sharper the heading change, the earlier.
  // The limit is physical — the turn rate the car holds at speed times the
  // corner's radius — so the AI brakes only where the road truly demands it,
  // and carries speed everywhere else. A timid rival is a boring rival.
  const corner = curvatureAhead(track, car.progress, 320);
  const radius = Math.abs(corner) > 0.02 ? 320 / Math.abs(corner) : Infinity;
  const cornerSpeed = Math.min(def.topSpeed, 1.35 * radius) * (0.94 + car.skill * 0.06);
  let throttle = 1;
  let brake = 0;
  let targetSpeed = def.topSpeed * (0.9 + car.skill * 0.1);
  if (playerDist !== null && playerDist !== undefined) {
    const gap = playerDist - car.dist;
    const band = Math.max(-1, Math.min(1, gap / 900));
    targetSpeed *= 1 + band * RUBBER_BAND;
  }
  if (speed > Math.min(targetSpeed, cornerSpeed)) {
    throttle = 0;
    brake = speed > cornerSpeed + 60 ? 1 : 0.35;
  }
  // A slower car directly ahead: lift, don't ram it.
  if (ahead && ahead.gap < 90 && ahead.speed < speed - 30) {
    throttle = 0;
    brake = Math.max(brake, 0.5);
  }
  // Drift only through the hairpin, when the car is already pointing in.
  const drift = Math.abs(corner) > 0.55 && speed > 300 && Math.abs(headingError) < 0.5;
  // Nitro, v3: burn a charge on a straight when behind the player, never in
  // a corner — the AI's comeback tool, and the reason a rival's exhaust
  // sometimes flares in the mirror. stepCar gates the charges and cooldown,
  // so this is only ever a request.
  const behind = playerDist !== null && playerDist !== undefined && car.dist < playerDist - 150;
  const nitro = !drift && Math.abs(corner) < 0.12 && speed > 420 && (behind || playerDist === null);
  return { throttle, brake, steer, drift, nitro };
}

/** The car directly ahead of `car` on the road, if one is close. */
function nearestCarAhead(car, cars) {
  let best = null;
  for (const other of cars) {
    if (other === car) continue;
    const gap = other.dist - car.dist;
    if (gap <= 0 || gap > 320) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const d = Math.hypot(dx, dy);
    if (d > 320) continue;
    // Which side is it on, from the car's nose.
    const side = Math.sign(dx * Math.sin(car.angle) - dy * Math.cos(car.angle)) || 1;
    if (!best || gap < best.gap) best = { gap, speed: other.speed, side, d };
  }
  return best;
}

/** A steering input that keeps a car near the centreline at a steady pace. */
export function autopilotSteer(car, track) {
  const target = pointAt(track, car.progress + 220);
  const err = shortAngle(Math.atan2(target.y - car.y, target.x - car.x) - car.angle);
  return Math.max(-1, Math.min(1, err * 2.2));
}
