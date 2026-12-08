/** Deterministic visual identity from a string: hue + small seeded RNG. */
export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function rng(seed: number) {
  let s = seed || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296;
}

/** Brand-adjacent hue wheel: violet, pink, cyan, plus a few accents. */
const HUES = [276, 330, 188, 300, 252, 210, 345, 160];
export function hueOf(key: string) {
  return HUES[hash(key) % HUES.length];
}
