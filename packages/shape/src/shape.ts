import { compose, sample, sampleRange, TAU, transform } from "@sinus/core";
import type { SinusSignal, SinusWave } from "@sinus/core";
import { boundsOf } from "./geometry.ts";
import type { Box, Matrix, Point, Polyline } from "./geometry.ts";

/**
 * Un arc : x(t) = Σ x[k] · cos(k·π·t), de même pour y, t allant de 0 à 1.
 * Les extrémités sont exactes : deux arcs qui se suivent peuvent former un angle net.
 */
export interface WaveArc {
  readonly x: readonly number[];
  readonly y: readonly number[];
}

export type WaveContour =
  | { readonly kind: "arcs"; readonly closed: boolean; readonly arcs: readonly WaveArc[] }
  /** Contour fermé et lisse, parcouru pour t de 0 à 1. */
  | { readonly kind: "series"; readonly closed: true; readonly x: SinusSignal; readonly y: SinusSignal };

/** Une forme entièrement décrite par des ondes. */
export interface WaveShape {
  readonly contours: readonly WaveContour[];
}

/** Coordonnée d'un arc sous forme de signal du Core. */
export function arcSignal(coefficients: readonly number[]): SinusSignal {
  const waves: SinusWave[] = [];
  coefficients.forEach((amplitude, k) => {
    if (k > 0 && amplitude !== 0) waves.push({ frequency: k / 2, amplitude, phase: Math.PI / 2 });
  });
  return { waves, offset: coefficients[0] ?? 0 };
}

const arcStart = (c: readonly number[]): number => c.reduce((sum, v) => sum + v, 0);
const arcEnd = (c: readonly number[]): number => c.reduce((sum, v, k) => sum + (k % 2 ? -v : v), 0);

/** Σ c[k] · cos(k·θ), par la récurrence de Clenshaw : un seul cosinus par point. */
function cosineSum(c: readonly number[], cos: number): number {
  let next = 0;
  let after = 0;
  for (let k = c.length - 1; k > 0; k--) {
    const value = c[k]! + 2 * cos * next - after;
    after = next;
    next = value;
  }
  return (c[0] ?? 0) + cos * next - after;
}

export interface FlattenOptions {
  /** Écart maximal entre la courbe et la ligne brisée, dans l'unité de la forme. */
  readonly tolerance: number;
}

const MAX_POINTS = 4096;

/** Transforme la forme en lignes brisées, prêtes à dessiner. */
export function flatten(shape: WaveShape, options: FlattenOptions): Polyline[] {
  const { tolerance } = options;
  if (!(tolerance > 0)) throw new RangeError("tolerance doit être supérieur à 0");
  // Écart d'une corde : au plus pas² · |courbure maximale| / 8.
  const steps = (bend: number) => Math.min(MAX_POINTS, Math.max(1, Math.ceil(Math.sqrt(bend / (8 * tolerance)))));

  return shape.contours.map((contour) => {
    if (contour.kind === "series") {
      const bend = Math.hypot(...[contour.x, contour.y].map((s) => s.waves.reduce((m, w) => m + (TAU * w.frequency) ** 2 * w.amplitude, 0)));
      const count = Math.max(3, steps(bend));
      const range = { step: 1 / count, count };
      const ys = sampleRange(contour.y, range);
      return Array.from(sampleRange(contour.x, range), (x, i): Point => [x, ys[i]!]);
    }
    const line: Point[] = [];
    for (const { x, y } of contour.arcs) {
      if (line.length === 0) line.push([arcStart(x), arcStart(y)]);
      if (x.length > 2 || y.length > 2 ) {
        const count = steps(Math.hypot(...[x, y].map((c) => c.reduce((m, v, k) => m + (k * Math.PI) ** 2 * Math.abs(v), 0))));
        for (let i = 1; i < count; i++) {
          const cos = Math.cos((Math.PI * i) / count);
          line.push([cosineSum(x, cos), cosineSum(y, cos)]);
        }
      }
      line.push([arcEnd(x), arcEnd(y)]);
    }
    return line;
  });
}

/** Position sur un contour, t allant de 0 à 1. */
export function pointAt(contour: WaveContour, t: number): Point {
  if (contour.kind === "series") return [sample(contour.x, t), sample(contour.y, t)];
  if (contour.arcs.length === 0) throw new RangeError("contour vide");
  const place = Math.min(Math.max(t, 0), 1) * contour.arcs.length;
  const index = Math.min(contour.arcs.length - 1, Math.floor(place));
  const cos = Math.cos(Math.PI * (place - index));
  const arc = contour.arcs[index]!;
  return [cosineSum(arc.x, cos), cosineSum(arc.y, cos)];
}

/** Applique une transformation affine aux ondes elles-mêmes : aucune perte. */
export function transformShape(shape: WaveShape, m: Matrix): WaveShape {
  const mix = (x: readonly number[], y: readonly number[], p: number, q: number, shift: number) =>
    Array.from({ length: Math.max(x.length, y.length, 1) }, (_, k) => p * (x[k] ?? 0) + q * (y[k] ?? 0) + (k === 0 ? shift : 0));
  const blend = (x: SinusSignal, y: SinusSignal, p: number, q: number, shift: number) =>
    compose([transform(x, { gain: p, offset: shift }), transform(y, { gain: q })]);
  return {
    contours: shape.contours.map((c): WaveContour =>
      c.kind === "series"
        ? { ...c, x: blend(c.x, c.y, m[0], m[2], m[4]), y: blend(c.x, c.y, m[1], m[3], m[5]) }
        : { ...c, arcs: c.arcs.map(({ x, y }) => ({ x: mix(x, y, m[0], m[2], m[4]), y: mix(x, y, m[1], m[3], m[5]) })) },
    ),
  };
}

/**
 * Ne garde que les premiers harmoniques. Les extrémités des arcs ne bougent pas.
 * À 0, les arcs deviennent des droites ; un contour en série garde toujours sa fréquence de base.
 */
export function limitHarmonics(shape: WaveShape, count: number): WaveShape {
  if (!(count >= 0)) throw new RangeError("count doit être positif ou nul");
  const cut = (c: readonly number[]): readonly number[] => {
    if (c.length <= count + 2) return c;
    const kept = [0, 0, ...c.slice(2, count + 2)];
    const start = arcStart(c) - arcStart(kept);
    const end = arcEnd(c) - arcEnd(kept);
    kept[0] = (start + end) / 2;
    kept[1] = (start - end) / 2;
    return kept;
  };
  const top = Math.max(1, count);
  const filter = (s: SinusSignal): SinusSignal => ({ ...s, waves: s.waves.filter((w) => w.frequency <= top) });
  return {
    contours: shape.contours.map((c): WaveContour =>
      c.kind === "series"
        ? { ...c, x: filter(c.x), y: filter(c.y) }
        : { ...c, arcs: c.arcs.map((arc) => ({ x: cut(arc.x), y: cut(arc.y) })) },
    ),
  };
}

export function composeShapes(shapes: readonly WaveShape[]): WaveShape {
  return { contours: shapes.flatMap((s) => s.contours) };
}

/** Boîte englobante, à `tolerance` près ; null si la forme est vide. */
export function shapeBounds(shape: WaveShape, tolerance: number): Box | null {
  return boundsOf(flatten(shape, { tolerance }));
}

/** Place la forme dans une boîte, centrée et sans changer ses proportions. */
export function fitShape(shape: WaveShape, box: Box, tolerance: number): WaveShape {
  const from = shapeBounds(shape, tolerance);
  if (!from) return shape;
  const [w, h] = [from.maxX - from.minX, from.maxY - from.minY];
  const scale = Math.min(w > 0 ? (box.maxX - box.minX) / w : Infinity, h > 0 ? (box.maxY - box.minY) / h : Infinity);
  const k = Number.isFinite(scale) ? scale : 1;
  const middle = (a: number, b: number, low: number, high: number) => (low + high) / 2 - (k * (a + b)) / 2;
  return transformShape(shape, [
    k, 0, 0, k,
    middle(from.minX, from.maxX, box.minX, box.maxX),
    middle(from.minY, from.maxY, box.minY, box.maxY),
  ]);
}
