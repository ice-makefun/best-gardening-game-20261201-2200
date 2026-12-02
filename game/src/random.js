// A small seeded random generator (mulberry32). The same seed always
// gives the same stream, so a staged screenshot is the same frame every
// time it is taken.
export function createRandom(seed) {
  let a = seed >>> 0;
  function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    // A number in [min, max).
    range(min, max) {
      return min + next() * (max - min);
    },
    // A whole number in [min, max).
    int(min, max) {
      return Math.floor(min + next() * (max - min));
    },
    // Pick one item from a list.
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    // True with probability p.
    chance(p) {
      return next() < p;
    },
  };
}
