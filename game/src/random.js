// A small seeded random generator (mulberry32), so a screenshot seed always
// stages the same race and a playtest can be repeated exactly.

/** A function that returns a deterministic pseudo-random number in [0, 1). */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number in [min, max] from `random`. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** Pick one element of `items` from `random`. */
export function randomPick(random, items) {
  return items[Math.floor(random() * items.length)];
}
