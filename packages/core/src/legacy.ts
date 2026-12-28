import { quantizeAmplitude, quantizePhase, waveError } from "./format.ts";
import type { Layout } from "./format.ts";
import { bound, canonicalize } from "./operations.ts";
import { TAU } from "./signal.ts";
import type { SinusSignal } from "./signal.ts";

/*
 * Pont avec les modules de legacy/, où S(t, f, a, p) = a · sin(f·t + p) : la fréquence y est en radians.
 */

/** Série à plat de legacy/noyau.js : [f, a, p, f, a, p…], f en radians par unité de t. */
export function fromRadianSeries(series: ArrayLike<number>): SinusSignal {
  if (series.length % 3 !== 0) throw new RangeError("la série doit contenir des triplets (f, a, p)");
  return {
    waves: Array.from({ length: series.length / 3 }, (_, i) => ({
      frequency: series[3 * i]! / TAU,
      amplitude: series[3 * i + 1]!,
      phase: series[3 * i + 2]!,
    })),
  };
}

/** Ondes de 3 octets de legacy/onde.js : fréquence entière, amplitude 1,6 · (a/255)², phase p/256 de tour. */
export function decodeLegacyWaves(bytes: Uint8Array): SinusSignal {
  if (bytes.length % 3 !== 0) throw new RangeError("il faut 3 octets par onde");
  const series: number[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    series.push(bytes[i]!, 1.6 * (bytes[i + 1]! / 255) ** 2, (bytes[i + 2]! * TAU) / 256);
  }
  return fromRadianSeries(series);
}

/** Réglages fixes du format de 3 octets, exprimés comme ceux de Compact. */
const TRIPLET: Layout = { free: false, square: true, bits: 8, frequencyBits: 0, peak: 1.6, reference: 1 };

export interface LegacyWavesResult {
  readonly bytes: Uint8Array;
  /** Plafond garanti de l'écart avec l'original, pour tout t. */
  readonly maxError: number;
}

/**
 * Format expérimental : 3 octets par onde, sans en-tête, lisible par les modules de legacy/.
 * Il n'accepte que des fréquences entières de 0 à 255 **radians** par unité de t et des amplitudes jusqu'à 1,6.
 * Un signal harmonique de période 1 s'y ramène par `transform(signal, { timeScale: 1 / TAU })`.
 */
export function encodeLegacyWaves(signal: SinusSignal): LegacyWavesResult {
  const { waves, offset = 0 } = canonicalize(signal);
  // Une constante devient une onde de fréquence nulle : a · sin(±π/2).
  const constant = { frequency: 0, amplitude: Math.abs(offset), phase: offset < 0 ? 1.5 * Math.PI : Math.PI / 2 };
  const bytes: number[] = [];
  let maxError = bound(signal) * 1e-12; // arrondis en virgule flottante
  for (const w of offset === 0 ? waves : [constant, ...waves]) {
    const rank = Math.round(w.frequency * TAU);
    if (Math.abs(w.frequency * TAU - rank) > 1e-12 * rank || rank > 255) {
      throw new RangeError("le format de 3 octets exige des fréquences entières, de 0 à 255 radians par unité de t");
    }
    if (w.amplitude > TRIPLET.peak) throw new RangeError("le format de 3 octets limite les amplitudes à 1,6");
    maxError += waveError(w, TRIPLET, 0);
    const amplitude = quantizeAmplitude(w.amplitude, TRIPLET);
    if (amplitude > 0) bytes.push(rank, amplitude, quantizePhase(w.phase, TRIPLET));
  }
  return { bytes: Uint8Array.from(bytes), maxError };
}
