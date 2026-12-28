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
