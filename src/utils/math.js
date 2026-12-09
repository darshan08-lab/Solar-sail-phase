/**
 * Clamp a numeric value within [min, max].
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Linearly interpolate between start and end by t.
 * @param {number} start
 * @param {number} end
 * @param {number} t
 * @returns {number}
 */
export function lerp(start, end, t) {
  return start + (end - start) * t;
}

/**
 * Remap a value from [inMin, inMax] to [outMin, outMax].
 * @param {number} value
 * @param {number} inMin
 * @param {number} inMax
 * @param {number} outMin
 * @param {number} outMax
 * @returns {number}
 */
export function remap(value, inMin, inMax, outMin, outMax) {
  if (inMax === inMin) {
    return outMin;
  }
  const t = (value - inMin) / (inMax - inMin);
  return lerp(outMin, outMax, t);
}

/**
 * Wrap a value cleanly into [0, max).
 * @param {number} value
 * @param {number} max
 * @returns {number}
 */
export function wrap(value, max) {
  if (max <= 0) {
    return 0;
  }
  return ((value % max) + max) % max;
}

/**
 * Create a deterministic pseudo-random number generator (Mulberry32).
 * @param {number} seed
 * @returns {() => number} Function returning floats in [0, 1).
 */
export function createSeededRng(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
