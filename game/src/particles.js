// Particles, skid marks and screen shake: the things that make speed visible.
// Smoke puffs from drifting tyres, sparks from a scrape, dust off the road, and
// speed lines at the screen edges when the car is flat out. Skid marks are
// stored as fading segments so a drifted corner stays readable after the car.

/** How many particles and skid segments are kept at most. */
const MAX_PARTICLES = 420;
const MAX_SKIDS = 700;

export function createParticles() {
  return { list: [], skids: [], shake: 0, shakeX: 0, shakeY: 0 };
}

export function spawnSmoke(particles, x, y, amount = 1) {
  for (let i = 0; i < amount; i += 1) {
    if (particles.list.length >= MAX_PARTICLES) return;
    particles.list.push({
      kind: 'smoke',
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 14,
      vx: (Math.random() - 0.5) * 30,
      vy: (Math.random() - 0.5) * 30 - 12,
      life: 0.55 + Math.random() * 0.35,
      age: 0,
      size: 7 + Math.random() * 8,
    });
  }
}

export function spawnSparks(particles, x, y, amount = 6) {
  for (let i = 0; i < amount; i += 1) {
    if (particles.list.length >= MAX_PARTICLES) return;
    const a = Math.random() * Math.PI * 2;
    const sp = 140 + Math.random() * 220;
    particles.list.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.25 + Math.random() * 0.25,
      age: 0,
      size: 2 + Math.random() * 2,
    });
  }
}

export function spawnDust(particles, x, y, amount = 1) {
  for (let i = 0; i < amount; i += 1) {
    if (particles.list.length >= MAX_PARTICLES) return;
    particles.list.push({
      kind: 'dust',
      x: x + (Math.random() - 0.5) * 18,
      y: y + (Math.random() - 0.5) * 18,
      vx: (Math.random() - 0.5) * 50,
      vy: (Math.random() - 0.5) * 50,
      life: 0.5 + Math.random() * 0.3,
      age: 0,
      size: 6 + Math.random() * 7,
    });
  }
}

/** Record a skid segment between a tyre's last and current positions. */
export function addSkid(particles, x1, y1, x2, y2) {
  particles.skids.push({ x1, y1, x2, y2, life: 5 });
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
    if (p.kind === 'smoke' || p.kind === 'dust') p.size += 26 * dt;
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
    particles.shakeX = (Math.random() - 0.5) * 2 * particles.shake * k;
    particles.shakeY = (Math.random() - 0.5) * 2 * particles.shake * k;
    if (particles.shakeTime <= 0) {
      particles.shake = 0;
      particles.shakeX = 0;
      particles.shakeY = 0;
    }
  }
}
