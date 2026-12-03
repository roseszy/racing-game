// Particles, skid marks and screen shake, v2: the things that make speed
// visible — and in v2 they are louder. Drift smoke is bigger, thicker and
// longer-lived, skid marks stay on the asphalt twice as long, and the shake
// answers every scrape and drift, so a corner taken sideways reads in a
// still frame as well as in motion.
import { createRandom } from './random.js';

/** How many particles and skid segments are kept at most. */
const MAX_PARTICLES = 520;
const MAX_SKIDS = 900;

/** A seeded draw, so a staged screenshot's smoke is the same every run. */
const seeded = createRandom(20261203);

export function createParticles() {
  return { list: [], skids: [], shake: 0, shakeX: 0, shakeY: 0 };
}

export function spawnSmoke(particles, x, y, amount = 1) {
  for (let i = 0; i < amount; i += 1) {
    if (particles.list.length >= MAX_PARTICLES) return;
    particles.list.push({
      kind: 'smoke',
      x: x + (seeded() - 0.5) * 18,
      y: y + (seeded() - 0.5) * 18,
      vx: (seeded() - 0.5) * 44,
      vy: (seeded() - 0.5) * 44 - 16,
      life: 0.75 + seeded() * 0.5,
      age: 0,
      size: 11 + seeded() * 12,
    });
  }
}

export function spawnSparks(particles, x, y, amount = 6) {
  for (let i = 0; i < amount; i += 1) {
    if (particles.list.length >= MAX_PARTICLES) return;
    const a = seeded() * Math.PI * 2;
    const sp = 140 + seeded() * 220;
    particles.list.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.25 + seeded() * 0.25,
      age: 0,
      size: 2 + seeded() * 2,
    });
  }
}

export function spawnDust(particles, x, y, amount = 1) {
  for (let i = 0; i < amount; i += 1) {
    if (particles.list.length >= MAX_PARTICLES) return;
    particles.list.push({
      kind: 'dust',
      x: x + (seeded() - 0.5) * 18,
      y: y + (seeded() - 0.5) * 18,
      vx: (seeded() - 0.5) * 50,
      vy: (seeded() - 0.5) * 50,
      life: 0.5 + seeded() * 0.3,
      age: 0,
      size: 6 + seeded() * 7,
    });
  }
}

/** Exhaust flames for a nitro burst: hot orange cores with yellow tips,
 * thrown backwards from the tailpipe, gone in a blink. */
export function spawnFlame(particles, x, y, angle, amount = 1) {
  for (let i = 0; i < amount; i += 1) {
    if (particles.list.length >= MAX_PARTICLES) return;
    const back = angle + Math.PI + (seeded() - 0.5) * 0.5;
    const sp = 120 + seeded() * 160;
    particles.list.push({
      kind: 'flame',
      x: x + (seeded() - 0.5) * 8,
      y: y + (seeded() - 0.5) * 8,
      vx: Math.cos(back) * sp,
      vy: Math.sin(back) * sp,
      life: 0.16 + seeded() * 0.14,
      age: 0,
      size: 7 + seeded() * 8,
    });
  }
}

/** Record a skid segment between a tyre's last and current positions. The
 * marks now live 8 seconds, so a drifted corner stays readable long after
 * the car that made it. */
export function addSkid(particles, x1, y1, x2, y2) {
  particles.skids.push({ x1, y1, x2, y2, life: 8 });
  if (particles.skids.length > MAX_SKIDS) particles.skids.splice(0, particles.skids.length - MAX_SKIDS);
}

/** A shake of `strength` pixels, decaying over `seconds`. */
export function addShake(particles, strength, seconds = 0.35) {
  particles.shake = Math.max(particles.shake, strength);
  particles.shakeTime = seconds;
  particles.shakeTotal = seconds;
}

export function stepParticles(particles, dt) {
  for (let i = particles.list.length - 1; i >= 0; i -= 1) {
    const p = particles.list[i];
    p.age += dt;
    if (p.age >= p.life) {
      particles.list.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'smoke' || p.kind === 'dust') p.size += 34 * dt;
    else {
      p.vx *= Math.exp(-3 * dt);
      p.vy *= Math.exp(-3 * dt);
    }
  }
  for (let i = particles.skids.length - 1; i >= 0; i -= 1) {
    particles.skids[i].life -= dt;
    if (particles.skids[i].life <= 0) particles.skids.splice(i, 1);
  }
  if (particles.shake > 0) {
    particles.shakeTime -= dt;
    const k = Math.max(0, particles.shakeTime / (particles.shakeTotal || 1));
    particles.shakeX = (seeded() - 0.5) * 2 * particles.shake * k;
    particles.shakeY = (seeded() - 0.5) * 2 * particles.shake * k;
    if (particles.shakeTime <= 0) {
      particles.shake = 0;
      particles.shakeX = 0;
      particles.shakeY = 0;
    }
  }
}
