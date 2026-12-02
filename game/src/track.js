// Track geometry: a closed Catmull-Rom loop through the track's control points,
// resampled into evenly spaced centreline points with cumulative distance, so
// the game can ask, for any world position, how far along the track it is, which
// way the road points there, and whether the position is on the asphalt.
import { HALF_WIDTH } from './config.js';

/** Spacing, in world pixels, between resampled centreline points. */
const SAMPLE_STEP = 10;

/** Catmull-Rom interpolation of four control points at t in [0, 1]. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/**
 * Build a track from its definition: smooth the control points into a loop,
 * resample it evenly, and precompute the cumulative length at each point.
 * Returns { points, length, cum, start, startAngle } where points[i] is
 * [x, y, angle] and cum[i] is the distance along the track to points[i].
 */
export function buildTrack(def) {
  const control = def.points;
  const count = control.length;
  const raw = [];
  const segmentsPerSpan = 24;
  for (let i = 0; i < count; i += 1) {
    const p0 = control[(i - 1 + count) % count];
    const p1 = control[i];
    const p2 = control[(i + 1) % count];
    const p3 = control[(i + 2) % count];
    for (let step = 0; step < segmentsPerSpan; step += 1) {
      raw.push(catmullRom(p0, p1, p2, p3, step / segmentsPerSpan));
    }
  }
  // Resample to even spacing so "distance along the track" is uniform.
  const points = [];
  let carried = 0;
  let prev = raw[0];
  let next = SAMPLE_STEP;
  for (let i = 1; i <= raw.length; i += 1) {
    const cur = raw[i % raw.length];
    let dx = cur[0] - prev[0];
    let dy = cur[1] - prev[1];
    let seg = Math.hypot(dx, dy);
    while (carried + seg >= next) {
      const t = (next - carried) / seg;
      const x = prev[0] + dx * t;
      const y = prev[1] + dy * t;
      points.push([x, y, 0]);
      dx = cur[0] - x;
      dy = cur[1] - y;
      seg = Math.hypot(dx, dy);
      prev = [x, y];
      carried = 0;
      next = SAMPLE_STEP;
    }
    carried += seg;
    prev = cur;
  }
  // Heading at each point, from its neighbours.
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    const a = points[(i - 1 + n) % n];
    const b = points[(i + 1) % n];
    points[i][2] = Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  const cum = [0];
  for (let i = 1; i < n; i += 1) {
    cum.push(cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const length = cum[n - 1] + Math.hypot(points[0][0] - points[n - 1][0], points[0][1] - points[n - 1][1]);
  // The start line sits on the first control point's span: the longest straight.
  const start = points[0];
  return { def, points, cum, length, start, startAngle: start[2] };
}

/** Index of the centreline point nearest (x, y), searching from a hint index. */
export function nearestIndex(track, x, y, hint = 0) {
  const { points } = track;
  const n = points.length;
  // Search a window around the hint first: a car moves about one point a
  // step, so its nearest point is nearby. A global search can snap across
  // the track where the road doubles back (the S-bend) and inflate the race
  // distance by hundreds of pixels a lap.
  const WINDOW = 40;
  let best = hint;
  let bestD = Infinity;
  for (let off = -WINDOW; off <= WINDOW; off += 1) {
    const i = (hint + off + n) % n;
    const dx = points[i][0] - x;
    const dy = points[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  if (bestD > 200 * 200) {
    // The hint is stale (spawn, or a shove across the track): fall back to a
    // global search, coarse then refined.
    for (let i = 0; i < n; i += 8) {
      const dx = points[i][0] - x;
      const dy = points[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    for (let off = -8; off <= 8; off += 1) {
      const i = (best + off + n) % n;
      const dx = points[i][0] - x;
      const dy = points[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

/** Distance along the track (0..length) of the centreline point nearest (x, y). */
export function progressAt(track, x, y, hint = 0) {
  const near = nearestIndex(track, x, y, hint);
  return { progress: track.cum[near.index], offTrack: near.dist - HALF_WIDTH, index: near.index };
}

/** The centreline point and heading at distance `d` along the track. */
export function pointAt(track, d) {
  const { points, cum, length } = track;
  let dist = ((d % length) + length) % length;
  let lo = 0;
  let hi = points.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cum[mid] <= dist) lo = mid;
    else hi = mid - 1;
  }
  const next = (lo + 1) % points.length;
  const span = (cum[next] - cum[lo] + length) % length || SAMPLE_STEP;
  const t = span === 0 ? 0 : ((dist - cum[lo] + length) % length) / span;
  const a = points[lo];
  const b = points[next];
  return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, angle: a[2] + shortAngle(b[2] - a[2]) * t };
}

/** Curvature ahead: the heading change over the next `ahead` pixels, in radians. */
export function curvatureAhead(track, progress, ahead) {
  const a = pointAt(track, progress).angle;
  const b = pointAt(track, progress + ahead).angle;
  return shortAngle(b - a);
}

/** The smallest signed angle equal to `angle`, in (-PI, PI]. */
export function shortAngle(angle) {
  let a = angle % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a <= -Math.PI) a += Math.PI * 2;
  return a;
}
