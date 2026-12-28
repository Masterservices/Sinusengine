import { TAU, wave } from "@sinus/core";
import type { Point, Polyline } from "./geometry.ts";
import { flatten } from "./shape.ts";
import type { FlattenOptions, WaveShape } from "./shape.ts";

/** Une onde qui traverse le plan : a · sin(2π(fx·x + fy·y) + p). */
export interface PlaneWave {
  /** Cycles par unité de longueur, selon x et selon y. */
  readonly frequency: readonly [fx: number, fy: number];
  readonly amplitude: number;
  /** En radians. La faire avancer déplace l'onde. */
  readonly phase: number;
}

/** Déplacement de chaque point selon sa place : la somme des ondes de chaque axe. */
export interface Deformation {
  readonly x: readonly PlaneWave[];
  readonly y: readonly PlaneWave[];
}

/**
 * Étirement maximal, plafond garanti. Sous 1, deux points distincts ne se rejoignent jamais :
 * les traits ne peuvent ni se croiser ni se replier. Au-delà, la forme reste calculable, mais sans cette garantie.
 */
export function strain(deformation: Deformation): number {
  return norm(deformation, (w) => TAU * Math.hypot(...w.frequency) * Math.abs(w.amplitude));
}

export function deformPoint([x, y]: Point, { x: along, y: across }: Deformation): Point {
  // S(1, f, a, p), où f est le nombre de cycles parcourus jusqu'au point.
  const shift = (waves: readonly PlaneWave[]) => {
    let sum = 0;
    for (const w of waves) sum += wave(1, w.frequency[0] * x + w.frequency[1] * y, w.amplitude, w.phase);
    return sum;
  };
  return [x + shift(along), y + shift(across)];
}

/** Déforme une forme. Les segments droits sont découpés autant que l'onde l'exige pour respecter `tolerance`. */
export function deformShape(shape: WaveShape, deformation: Deformation, { tolerance }: FlattenOptions): Polyline[] {
  assertDeformation(deformation);
  const stretch = strain(deformation);
  const lines = flatten(shape, { tolerance: tolerance / 2 / (1 + stretch) });
  if (stretch === 0) return lines;
  // Même règle que pour une courbe : écart d'une corde ≤ pas² · courbure / 8.
  const bend = norm(deformation, (w) => (TAU * Math.hypot(...w.frequency)) ** 2 * Math.abs(w.amplitude));
  const step = Math.sqrt((4 * tolerance) / bend);
  return lines.map((line, i) => {
    const out: Point[] = [];
    line.forEach((a, k) => {
      const b = line[k + 1] ?? (shape.contours[i]!.closed ? line[0]! : a);
      const count = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      if (out.length + count > MAX_POINTS) throw new RangeError("déformation trop fine pour cette tolérance");
      for (let n = 0; n < count; n++) {
        out.push(deformPoint([a[0] + ((b[0] - a[0]) * n) / count, a[1] + ((b[1] - a[1]) * n) / count], deformation));
      }
    });
    return out;
  });
}

const MAX_POINTS = 1e6;

const norm = (d: Deformation, of: (w: PlaneWave) => number): number =>
  Math.hypot(...[d.x, d.y].map((waves) => waves.reduce((sum, w) => sum + of(w), 0)));

function assertDeformation(d: Deformation): void {
  for (const w of [...d.x, ...d.y]) {
    if (![...w.frequency, w.amplitude, w.phase].every(Number.isFinite)) throw new RangeError("déformation invalide");
  }
}
