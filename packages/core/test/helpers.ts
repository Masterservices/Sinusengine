import type { SinusSignal } from "../src/index.ts";

/** Hasard reproductible (mulberry32). */
export function random(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

export function randomSignal(next: () => number, count: number, harmonic = false): SinusSignal {
  return {
    offset: next() * 2 - 1,
    waves: Array.from({ length: count }, () => ({
      frequency: harmonic ? Math.ceil(next() * 40) : (next() * 2 - 1) * 40,
      amplitude: next() * 2 - 1,
      phase: (next() * 2 - 1) * 10,
    })),
  };
}
