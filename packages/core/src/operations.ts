import { assertFinite, TAU } from "./signal.ts";
import type { SinusSignal, SinusWave } from "./signal.ts";

/** Additionne des signaux. Les ondes sont conservées telles quelles ; les métadonnées, propres à chaque signal, ne le sont pas. */
export function compose(signals: readonly SinusSignal[]): SinusSignal {
  return {
    waves: signals.flatMap((s) => s.waves),
    offset: signals.reduce((sum, s) => sum + (s.offset ?? 0), 0),
  };
}

export interface Transform {
  /** Multiplie toute la valeur, offset compris (1 par défaut). */
  readonly gain?: number;
  /** 2 = deux fois plus rapide (1 par défaut). */
  readonly timeScale?: number;
  /** Avance le signal de cette durée, mesurée après timeScale (0 par défaut). */
  readonly timeShift?: number;
  /** Radians ajoutés à chaque onde (0 par défaut). */
  readonly phaseShift?: number;
  /** Ajouté après le gain (0 par défaut). */
  readonly offset?: number;
}

const metadataOf = ({ metadata }: SinusSignal) => (metadata === undefined ? {} : { metadata });

/** Rend y(t) = gain · s(timeScale · t + timeShift) + offset, chaque onde étant déphasée de phaseShift. */
export function transform(signal: SinusSignal, change: Transform): SinusSignal {
  const { gain = 1, timeScale = 1, timeShift = 0, phaseShift = 0, offset = 0 } = change;
  return {
    waves: signal.waves.map((w) => ({
      frequency: w.frequency * timeScale,
      amplitude: w.amplitude * gain,
      phase: w.phase + TAU * w.frequency * timeShift + phaseShift,
    })),
    offset: (signal.offset ?? 0) * gain + offset,
    ...metadataOf(signal),
  };
}

/** Ramène un angle dans [0, 2π[. */
export function wrapPhase(phase: number): number {
  const wrapped = phase - TAU * Math.floor(phase / TAU);
  return wrapped >= 0 && wrapped < TAU ? wrapped : 0;
}

/**
 * Forme canonique : même courbe, écriture unique.
 * Fréquences positives et croissantes, sans doublon ; amplitudes positives ; phases dans [0, 2π[.
 * Les ondes de fréquence nulle, qui sont constantes, rejoignent l'offset.
 */
export function canonicalize(signal: SinusSignal): SinusSignal {
  assertFinite(signal);
  let offset = signal.offset ?? 0;
  const groups = new Map<number, SinusWave[]>();
  for (const w of signal.waves) {
    if (w.amplitude === 0) continue;
    if (w.frequency === 0) {
      offset += w.amplitude * Math.sin(w.phase);
      continue;
    }
    // a·sin(-x + p) = a·sin(x + π - p)
    const positive = w.frequency > 0 ? w : { ...w, frequency: -w.frequency, phase: Math.PI - w.phase };
    const group = groups.get(positive.frequency);
    if (group) group.push(positive);
    else groups.set(positive.frequency, [positive]);
  }
  const waves: SinusWave[] = [];
  for (const [frequency, group] of groups) {
    const merged = mergeSameFrequency(group);
    if (merged) waves.push({ frequency, ...merged });
  }
  return { waves: waves.sort((a, b) => a.frequency - b.frequency), offset, ...metadataOf(signal) };
}

function mergeSameFrequency(group: readonly SinusWave[]): { amplitude: number; phase: number } | null {
  if (group.length === 1) {
    const { amplitude, phase } = group[0]!;
    return { amplitude: Math.abs(amplitude), phase: wrapPhase(amplitude < 0 ? phase + Math.PI : phase) };
  }
  let x = 0;
  let y = 0;
  let total = 0;
  for (const w of group) {
    x += w.amplitude * Math.cos(w.phase);
    y += w.amplitude * Math.sin(w.phase);
    total += Math.abs(w.amplitude);
  }
  const amplitude = Math.hypot(x, y);
  // Des ondes opposées s'annulent : il ne reste que du bruit d'arrondi.
  return amplitude <= total * 1e-15 ? null : { amplitude, phase: wrapPhase(Math.atan2(y, x)) };
}

/** Plafond garanti de |s(t)|, pour tout t : |offset| + somme des |amplitudes|. */
export function bound(signal: SinusSignal): number {
  return signal.waves.reduce((sum, w) => sum + Math.abs(w.amplitude), Math.abs(signal.offset ?? 0));
}

/** Valeur efficace sur une durée infinie. */
export function rms(signal: SinusSignal): number {
  const { waves, offset } = canonicalize(signal);
  return Math.hypot(offset ?? 0, ...waves.map((w) => w.amplitude / Math.SQRT2));
}

export interface NormalizeOptions {
  /** "bound" garantit |s(t)| ≤ target ; "rms" fixe la valeur efficace. */
  readonly by?: "bound" | "rms";
  readonly target?: number;
}

/** Met le signal à l'échelle. Un signal nul est rendu inchangé. */
export function normalize(signal: SinusSignal, options: NormalizeOptions = {}): SinusSignal {
  const { by = "bound", target = 1 } = options;
  assertFinite(signal);
  if (!Number.isFinite(target) || target < 0) throw new RangeError("target doit être un nombre fini, positif ou nul");
  const level = by === "rms" ? rms(signal) : bound(signal);
  return level === 0 ? signal : transform(signal, { gain: target / level });
}
