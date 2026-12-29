// rng.js — deterministic seeded randomness and smooth value noise.
// Every scatter, tree and shard in Sundara Isles comes from these helpers,
// so the island is byte-for-byte the same on every visit and every machine.

export const WORLD_SEED = 20261224;

// mulberry32: tiny fast PRNG with a 32-bit state, plenty for placement.
export function makeRng(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Hash a pair of integer lattice coordinates to a stable value in [0, 1).
export function latticeHash(ix, iy, seed) {
  let h = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 974634211);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothStep(t) {
  return t * t * (3 - 2 * t);
}

// Bilinear value noise at world scale `cell` (world units per lattice cell).
export function valueNoise(x, y, cell, seed) {
  const gx = x / cell;
  const gy = y / cell;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = smoothStep(gx - ix);
  const fy = smoothStep(gy - iy);
  const a = latticeHash(ix, iy, seed);
  const b = latticeHash(ix + 1, iy, seed);
  const c = latticeHash(ix, iy + 1, seed);
  const d = latticeHash(ix + 1, iy + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

// Fractal noise: three octaves, returns roughly [0, 1).
export function fractalNoise(x, y, cell, seed) {
  const n1 = valueNoise(x, y, cell, seed);
  const n2 = valueNoise(x, y, cell / 2.13, seed + 101);
  const n3 = valueNoise(x, y, cell / 4.71, seed + 733);
  return (n1 * 0.55 + n2 * 0.3 + n3 * 0.15);
}

export function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Shortest signed turn from angle a to angle b, in (-PI, PI].
export function angleDelta(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function distance(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}
