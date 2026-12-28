import { ByteReader, ByteWriter, TAU } from "@sinus/core";
import { COORDINATE_MAX, COORDINATE_MIN, readContour, SERIES_GAIN } from "./decode.ts";
import { cubicAt, endOf } from "./geometry.ts";
import type { PathContour, Point, Segment } from "./geometry.ts";
import { flatten } from "./shape.ts";

/*
 * Porté de legacy/trait.js (encS, chaine, fourier). Les tests exigent les mêmes octets que l'original :
 * l'ordre des calculs compte, y compris dans les arrondis.
 */

const MAX_DEPTH = 9;
const MAX_TERMS = 15;
const NODES = 64;
/** Cosinus de k·θ aux nœuds de Tchebychev : une droite y devient un seul cosinus. */
const COSINES = Array.from({ length: 17 }, (_, k) =>
  Array.from({ length: NODES }, (_, j) => Math.sin(((k * (j + 0.5)) / NODES) * Math.PI + Math.PI / 2)),
);

const length = (x: number, y: number) => Math.sqrt(x * x + y * y);
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
const toWord = (v: number) => clamp(Math.round(((v + 1) / 4) * 65535), 0, 65535);
const snap = (v: number) => (toWord(v) / 65535) * 4 - 1;

interface EncodedArc {
  readonly to: Point;
  readonly x: readonly number[];
  readonly y: readonly number[];
}

function cumulativeLengths(points: readonly Point[]): number[] {
  const total = [0];
  for (let i = 1; i < points.length; i++) {
    total.push(total[i - 1]! + length(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]));
  }
  return total;
}

/** Une suite de points sans angle devient des arcs ; on coupe en deux tant que la tolérance n'est pas tenue. */
function fitArcs(points: readonly Point[], tolerance: number, out: EncodedArc[], legacy: boolean, depth = 0): void {
  const along = cumulativeLengths(points);
  const last = points.length - 1;
  const total = along[last]!;
  const from: Point = [snap(points[0]![0]), snap(points[0]![1])];
  const to: Point = [snap(points[last]![0]), snap(points[last]![1])];
  const chord = length(to[0] - from[0], to[1] - from[1]);

  const split = () => {
    let parts = points;
    let half = 1;
    if (last < 2) {
      const [a, b] = [points[0]!, points[1]!];
      parts = [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b];
    } else {
      while (half < last - 1 && along[half]! < total / 2) half++;
    }
    fitArcs(parts.slice(0, half + 1), tolerance, out, legacy, depth + 1);
    fitArcs(parts.slice(half), tolerance, out, legacy, depth + 1);
  };

  if (total < tolerance || (legacy && chord > total * 0.9999) || last < 2) {
    out.push({ to: total < tolerance ? points[last]! : to, x: [], y: [] });
    return;
  }
  if (chord < total * 0.4 && depth < MAX_DEPTH) return split();

  // Écart entre la courbe et sa corde, aux nœuds de Tchebychev.
  const gaps: [number[], number[]] = [[], []];
  for (let j = 0, i = 0; j < NODES; j++) {
    const s = (1 - COSINES[1]![j]!) / 2;
    const d = s * total;
    while (i < last - 1 && along[i + 1]! < d) i++;
    const u = (d - along[i]!) / (along[i + 1]! - along[i]! || 1);
    const [a, b] = [points[i]!, points[i + 1]!];
    for (const k of [0, 1] as const) gaps[k].push(a[k] + (b[k] - a[k]) * u - (from[k] + (to[k] - from[k]) * s));
  }

  let fits = true;
  const [x, y] = gaps.map((gap) => {
    if (Math.max(...gap.map(Math.abs)) < tolerance) return [];
    const terms: number[] = [];
    for (let k = 2; k < 17; k++) {
      let v = 0;
      for (let j = 0; j < NODES; j++) v += gap[j]! * COSINES[k]![j]!;
      v *= 2 / NODES;
      terms.push(clamp(Math.round((v < 0 ? -1 : 1) * Math.sqrt(Math.min(1, Math.abs(v) / (2 * chord || 1))) * 127), -127, 127));
    }
    const count = shortestFit(terms, gap, chord, tolerance);
    if (count === null) fits = false;
    return terms.slice(0, count ?? MAX_TERMS);
  }) as [number[], number[]];

  if (!fits && depth < MAX_DEPTH) return split();
  out.push({ to, x, y });
}

/** Plus petit nombre de termes qui respecte la tolérance, quantification comprise. */
function shortestFit(terms: readonly number[], gap: readonly number[], chord: number, tolerance: number): number | null {
  for (let count = 1; count <= MAX_TERMS; count++) {
    const c = [0, 0];
    for (let i = 0; i < count; i++) {
      let v = terms[i]! / 127;
      v *= Math.abs(v) * 2 * chord;
      c.push(v);
      c[i & 1]! -= v;
    }
    let error = 0;
    for (let j = 0; j < NODES && error < tolerance; j++) {
      let v = 0;
      for (let k = 0; k < c.length; k++) v += c[k]! * COSINES[k]![j]!;
      error = Math.max(error, Math.abs(v - gap[j]!));
    }
    if (error < tolerance) return count;
  }
  return null;
}

/** Plus grande distance entre la série encodée et les points de départ. */
function seriesError(bytes: Uint8Array, points: readonly Point[]): number {
  const contour = readContour(new ByteReader(bytes), 1);
  let worst = 0;
  for (const [x, y] of flatten({ contours: [contour] }, { tolerance: 1e-5 })[0]!) {
    let best = Infinity;
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1]!, points[i]!];
      const [u, v] = [b[0] - a[0], b[1] - a[1]];
      const t = clamp(((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v || 1), 0, 1);
      best = Math.min(best, length(x - a[0] - t * u, y - a[1] - t * v));
    }
    worst = Math.max(worst, best);
  }
  return worst;
}

/** Contour fermé et lisse : une série de Fourier par axe, ou null si elle serait trop longue. */
function fitSeries(points: readonly Point[], tolerance: number): Uint8Array | null {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const center: Point = [(x0 + x1) / 2, (y0 + y1) / 2];
  const half = Math.max(x1 - x0, y1 - y0) / 2 || 0.001;
  const scale = snap(half - 1) + 1 || half;
  const along = cumulativeLengths(points);
  const total = along[along.length - 1]!;
  const n = clamp(Math.round(total / tolerance / 8), 64, 360);
  const samples: Point[] = [];
  for (let j = 0, i = 0; j < n; j++) {
    const d = (total * j) / n;
    while (i < points.length - 2 && along[i + 1]! < d) i++;
    const u = (d - along[i]!) / (along[i + 1]! - along[i]! || 1);
    const [a, b] = [points[i]!, points[i + 1]!];
    samples.push([(a[0] + (b[0] - a[0]) * u - center[0]) / scale, (a[1] + (b[1] - a[1]) * u - center[1]) / scale]);
  }
  const sines = Array.from({ length: n }, (_, j) => Math.sin((j / n) * TAU));
  const cosines = Array.from({ length: n }, (_, j) => Math.sin((j / n) * TAU + Math.PI / 2));

  const axis = (a: 0 | 1): number[] | null => {
    const out: number[] = [];
    let quiet = 0;
    for (let k = 0; k <= Math.min(120, n / 2 - 1) && out.length < 765; k++) {
      let c = 0;
      let d = 0;
      for (let j = 0; j < n; j++) {
        const w = (k * j) % n;
        d += samples[j]![a] * sines[w]!;
        c += samples[j]![a] * cosines[w]!;
      }
      const mean = (k ? 2 : 1) / n;
      c *= mean;
      d *= mean;
      const amplitude = length(c, d);
      if (amplitude * scale < tolerance * 0.4) {
        if (++quiet > 9 && k > 12) break;
        continue;
      }
      quiet = 0;
      const q = Math.min(255, Math.round(Math.sqrt(amplitude / SERIES_GAIN) * 255));
      const turn = Math.atan2(c, d) / TAU;
      if (q) out.push(k, q, Math.round((turn < 0 ? turn + 1 : turn) * 256) & 255);
      if (out.length > 90) return null;
    }
    return out;
  };
  const x = axis(0);
  const y = x && axis(1);
  if (!y) return null;
  const out = new ByteWriter();
  out.u8(0);
  for (const v of [center[0], center[1], scale - 1]) writeCoordinate(out, v);
  for (const v of [x.length / 3, y.length / 3, ...x, ...y]) out.u8(v);
  return out.finish();
}

function writeCoordinate(out: ByteWriter, v: number): void {
  const word = toWord(v);
  out.u8(word >> 8);
  out.u8(word);
}

/** Découpe un contour aux angles, courbes remplacées par des points, à l'échelle `k`. */
function smoothRuns(contour: PathContour, k: number, tolerance: number): { runs: Point[][]; smooth: boolean } {
  const { start } = contour;
  const segments: Segment[] = [...contour.segments];
  const end = endOf(segments[segments.length - 1]!);
  const gap = length(end[0] - start[0], end[1] - start[1]);
  if (contour.closed && gap > 1e-6 * Math.max(1, Math.abs(start[0]), Math.abs(start[1]))) segments.push(start);

  const runs: Point[][] = [];
  let run: Point[] = [[start[0] * k, start[1] * k]];
  let from = start;
  let direction: Point | null = null;
  let smooth = true;
  const visible = (v: Point) => length(v[0], v[1]) * k > 1e-6;
  for (const s of segments) {
    const to = endOf(s);
    const chord: Point = [to[0] - from[0], to[1] - from[1]];
    const leaving: Point[] = s.length === 6 ? [[s[0] - from[0], s[1] - from[1]], [s[2] - from[0], s[3] - from[1]], chord] : [chord];
    const arriving: Point[] = s.length === 6 ? [[to[0] - s[2], to[1] - s[3]], [to[0] - s[0], to[1] - s[1]], chord] : [chord];
    const first = leaving.find(visible);
    const last = arriving.find(visible);
    if (!first || !last) {
      from = to;
      continue;
    }
    if (direction && isCorner(direction, first)) {
      runs.push(run);
      run = [run[run.length - 1]!];
      smooth = false;
    }
    if (s.length === 6) {
      const count = clamp(Math.ceil((length(chord[0], chord[1]) * k) / tolerance / 12) + 8, 8, 40);
      for (let i = 1; i <= count; i++) {
        const p = cubicAt(from, s, i / count);
        run.push([p[0] * k, p[1] * k]);
      }
    } else {
      run.push([to[0] * k, to[1] * k]);
    }
    direction = last;
    from = to;
  }
  if (run.length > 1) runs.push(run);
  return { runs, smooth };
}

const isCorner = (u: Point, v: Point) =>
  (u[0] * v[0] + u[1] * v[1]) / (length(u[0], u[1]) * length(v[0], v[1])) < 0.975;

export interface OutlineOptions {
  /** Longueur qui vaut 1 dans le format ; les coordonnées doivent tenir entre −1 et 3 unités. */
  readonly unit: number;
  /** Écart visé sur chaque axe, dans l'unité des coordonnées. */
  readonly tolerance: number;
  /**
   * `true` rend exactement les octets de l'encodeur d'origine. Il dépasse parfois la tolérance : grands contours
   * ronds (phase sur 8 bits) et longues courbes presque droites. Par défaut, ces deux cas sont vérifiés.
   */
  readonly legacy?: boolean;
}

/** Encode des contours, sans en-tête : le même groupe de tracés que dans un fichier .sin. */
export function encodeOutline(path: readonly PathContour[], options: OutlineOptions): Uint8Array {
  const { unit, tolerance, legacy = false } = options;
  if (!(unit > 0) || !Number.isFinite(unit)) throw new RangeError("unit doit être un nombre fini, supérieur à 0");
  if (!(tolerance > 0) || !Number.isFinite(tolerance)) throw new RangeError("tolerance doit être un nombre fini, supérieur à 0");
  const k = 1 / unit;
  const eps = tolerance * k;
  for (const c of path) {
    // Une courbe de Bézier reste dans l'enveloppe de ses points de contrôle.
    for (const v of [...c.start, ...c.segments.flat()]) {
      if (!(v * k >= COORDINATE_MIN && v * k <= COORDINATE_MAX)) throw new RangeError(`coordonnée ${v} hors de la plage permise par unit`);
    }
  }
  const encoded: Uint8Array[] = [];
  for (const contour of path) {
    if (contour.segments.length === 0) continue;
    const { runs, smooth } = smoothRuns(contour, k, eps);
    if (runs.length === 0) continue;
    const arcs: EncodedArc[] = [];
    for (const run of runs) fitArcs(run, eps, arcs, legacy);
    const out = new ByteWriter();
    out.u8(2 | (contour.closed ? 0 : 1));
    out.varuint(arcs.length);
    for (const v of runs[0]![0]!) writeCoordinate(out, v);
    for (const { to, x, y } of arcs) {
      for (const v of to) writeCoordinate(out, v);
      out.u8((x.length << 4) | y.length);
      for (const v of [...x, ...y]) out.u8(v + 128);
    }
    let bytes = out.finish();
    if (contour.closed && smooth && runs.length === 1) {
      const series = fitSeries(runs[0]!, eps);
      if (series && series.length < bytes.length && (legacy || seriesError(series, runs[0]!) <= eps)) bytes = series;
    }
    encoded.push(bytes);
  }
  const out = new ByteWriter();
  out.varuint(encoded.length);
  for (const bytes of encoded) out.bytes(bytes);
  return out.finish();
}
