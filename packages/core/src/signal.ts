import type { Metadata } from "./metadata.ts";

/** Une onde : amplitude · sin(2π · frequency · t + phase). */
export interface SinusWave {
  /** En cycles par unité de t (des hertz si t est en secondes). */
  readonly frequency: number;
  readonly amplitude: number;
  /** En radians. */
  readonly phase: number;
}

/** Une somme d'ondes, décalée de `offset` (0 par défaut). */
export interface SinusSignal {
  readonly waves: readonly SinusWave[];
  readonly offset?: number;
  /** Sans effet sur la courbe. */
  readonly metadata?: Metadata;
}

export const TAU = 2 * Math.PI;

/** La seule fonction trigonométrique du moteur : S(t, f, a, p) = a · sin(2πft + p). */
export function wave(t: number, frequency: number, amplitude: number, phase: number): number {
  const cycles = frequency * t;
  // On retire les tours entiers avant de multiplier par 2π : moins d'arrondi quand t est grand.
  return amplitude * Math.sin(TAU * (cycles - Math.round(cycles)) + phase);
}

/** Lève une RangeError si un paramètre n'est pas un nombre fini. */
export function assertFinite(signal: SinusSignal): void {
  if (!Number.isFinite(signal.offset ?? 0)) throw new RangeError("offset doit être un nombre fini");
  signal.waves.forEach((w, i) => {
    if (!Number.isFinite(w.frequency) || !Number.isFinite(w.amplitude) || !Number.isFinite(w.phase)) {
      throw new RangeError(`l'onde ${i} contient une valeur non finie`);
    }
  });
}

export function sample(signal: SinusSignal, t: number): number {
  let value = signal.offset ?? 0;
  for (const w of signal.waves) value += wave(t, w.frequency, w.amplitude, w.phase);
  return value;
}

export interface SampleRange {
  /** Premier instant (0 par défaut). */
  readonly start?: number;
  /** Écart entre deux échantillons. */
  readonly step: number;
  readonly count: number;
}

/** Entre deux calculs exacts, l'onde avance par rotation ; cela borne le cumul des arrondis. */
const RESYNC = 128;

/** Échantillonne à intervalles réguliers. Même résultat que `sample`, à l'arrondi près, en plus rapide. */
export function sampleRange(signal: SinusSignal, range: SampleRange): Float64Array {
  const { start = 0, step, count } = range;
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError("count doit être un entier positif ou nul");
  if (!Number.isFinite(start) || !Number.isFinite(step)) throw new RangeError("start et step doivent être finis");
  const out = new Float64Array(count).fill(signal.offset ?? 0);
  for (const { frequency, amplitude, phase } of signal.waves) {
    const turnSin = wave(step, frequency, 1, 0);
    const turnCos = wave(step, frequency, 1, Math.PI / 2);
    for (let from = 0; from < count; from += RESYNC) {
      const to = Math.min(count, from + RESYNC);
      const t = start + from * step;
      let sin = wave(t, frequency, amplitude, phase);
      let cos = wave(t, frequency, amplitude, phase + Math.PI / 2);
      for (let i = from; i < to; i++) {
        out[i]! += sin;
        const next = sin * turnCos + cos * turnSin;
        cos = cos * turnCos - sin * turnSin;
        sin = next;
      }
    }
  }
  return out;
}
