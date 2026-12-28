import { wave } from "./signal.ts";
import type { SinusSignal, SinusWave } from "./signal.ts";

export interface AnalyzeOptions {
  /** Durée couverte par les échantillons (1 par défaut). */
  readonly period?: number;
  /** Nombre d'harmoniques gardés ; au plus la moitié du nombre d'échantillons, valeur par défaut. */
  readonly harmonics?: number;
}

/**
 * Reconstruit un signal périodique à partir d'échantillons réguliers d'une période
 * (l'échantillon i est pris à i · period / n). Avec tous les harmoniques, il repasse par chaque échantillon.
 */
export function analyze(samples: ArrayLike<number>, options: AnalyzeOptions = {}): SinusSignal {
  const n = samples.length;
  const { period = 1, harmonics = n >> 1 } = options;
  if (n === 0) throw new RangeError("il faut au moins un échantillon");
  if (!(period > 0) || !Number.isFinite(period)) throw new RangeError("period doit être un nombre fini, supérieur à 0");
  if (!Number.isSafeInteger(harmonics) || harmonics < 0 || harmonics > n >> 1) {
    throw new RangeError(`harmonics doit être un entier entre 0 et ${n >> 1}`);
  }
  let sum = 0;
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(samples[i]!)) throw new RangeError(`l'échantillon ${i} n'est pas un nombre fini`);
    sum += samples[i]!;
  }
  const sines = Float64Array.from({ length: n }, (_, i) => wave(i / n, 1, 1, 0));
  const cosines = Float64Array.from({ length: n }, (_, i) => wave(i / n, 1, 1, Math.PI / 2));
  const base = 1 / period;
  const waves: SinusWave[] = [];
  for (let k = 1; k <= harmonics; k++) {
    let inSine = 0;
    let inCosine = 0;
    for (let i = 0, turn = 0; i < n; i++, turn = (turn + k) % n) {
      inSine += samples[i]! * sines[turn]!;
      inCosine += samples[i]! * cosines[turn]!;
    }
    // À la fréquence limite (k = n/2), l'onde n'a qu'une composante et compte une seule fois.
    const scale = 2 * k === n ? 1 / n : 2 / n;
    const amplitude = Math.hypot(inSine, inCosine) * scale;
    if (amplitude > 0) waves.push({ frequency: k * base, amplitude, phase: Math.atan2(inCosine, inSine) });
  }
  return { waves, offset: sum / n };
}
