import assert from "node:assert/strict";
import { test } from "node:test";
import { random } from "../../core/test/helpers.ts";
import {
  applyMatrix, arc, boundsOf, composeShapes, deformPoint, deformShape, ellipse, exactShape, flatten, layerLines, layersToSvg, multiply, pointAt,
  polygon, polyline, strain,
} from "../src/index.ts";
import type { Deformation, Matrix, PathContour, Point, Segment } from "../src/index.ts";
import { cubicAt, stretchOf } from "../src/geometry.ts";
import { distance, sampled } from "./helpers.ts";

const near = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} au lieu de ${b}`);
const square = exactShape([polygon([[0, 0], [100, 0], [100, 100], [0, 100]])]);
const none: Deformation = { x: [], y: [] };
const ripple = (amplitude: number, f = 0.02): Deformation => ({ x: [], y: [{ frequency: [f, 0], amplitude, phase: 0 }] });
const area = (line: readonly Point[]) =>
  line.reduce((s, p, i) => s + (p[0] * line[(i + 1) % line.length]![1] - line[(i + 1) % line.length]![0] * p[1]) / 2, 0);

test("exactShape : droites et courbes de Bézier sans perte, angles compris", () => {
  const next = random(80);
  const v = () => next() * 1000 - 500;
  for (let i = 0; i < 200; i++) {
    const segments = Array.from({ length: 4 }, (): Segment => (next() < 0.5 ? [v(), v()] : [v(), v(), v(), v(), v(), v()]));
    const path: PathContour = { start: [v(), v()], segments, closed: false };
    const contour = exactShape([path]).contours[0]!;
    let from = path.start;
    segments.forEach((s, k) => {
      for (const u of [0, 0.2, 0.5, 0.9, 1]) {
        const t = (1 - Math.cos(Math.PI * u)) / 2;
        const to: Point = [s.at(-2)!, s.at(-1)!];
        const want = s.length === 6 ? cubicAt(from, s, t) : [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
        const got = pointAt(contour, (k + u) / segments.length);
        near(got[0], want[0]!, 1e-9);
        near(got[1], want[1]!, 1e-9);
      }
      from = [s.at(-2)!, s.at(-1)!];
    });
  }
  near(Math.abs(area(flatten(square, { tolerance: 0.1 })[0]!)), 10000);
});

test("arcs et lignes ouvertes", () => {
  for (const [from, to] of [[0, 2 * Math.PI], [1, 0.5], [-1, 3]] as const) {
    const path = arc([10, 20], 50, 50, from, to);
    for (const p of sampled([path], 30)[0]!) near(Math.hypot(p[0] - 10, p[1] - 20), 50, 50 * 0.0003);
    near(path.start[0], 10 + 50 * Math.cos(from));
    near(path.segments.at(-1)!.at(-1)!, 20 + 50 * Math.sin(to));
  }
  assert.throws(() => arc([0, 0], 1, 1, 0, 7), RangeError);
  assert.throws(() => polyline([[0, 0]]), RangeError);
  assert.equal(exactShape([polyline([[0, 0], [1, 1]])]).contours[0]!.closed, false);
});

test("la déformation est locale et suit la formule", () => {
  const d = ripple(5);
  for (const [x, y] of [[0, 0], [12.5, 40], [37.5, 7]] as Point[]) {
    const [u, v] = deformPoint([x, y], d);
    near(u, x);
    near(v, y + 5 * Math.sin(2 * Math.PI * 0.02 * x));
  }
  near(deformPoint([12.5, 0], d)[1], 5);
  near(deformPoint([37.5, 0], d)[1], -5);
});

test("les droites se courbent, à la tolérance demandée", () => {
  const d: Deformation = { x: [{ frequency: [0.01, 0.03], amplitude: 2, phase: 1 }], y: [{ frequency: [0.02, 0], amplitude: 5, phase: 0 }] };
  const dense = flatten(square, { tolerance: 0.1 })[0]!.flatMap((a, i, l) => {
    const b = l[(i + 1) % l.length]!;
    return Array.from({ length: 3000 }, (_, k): Point => deformPoint([a[0] + ((b[0] - a[0]) * k) / 3000, a[1] + ((b[1] - a[1]) * k) / 3000], d));
  });
  for (const tolerance of [1, 0.1]) {
    const lines = deformShape(square, d, { tolerance });
    // La mesure se fait contre une ligne dense, elle-même exacte à 0,04 près.
    assert.ok(distance(lines, [dense]) <= tolerance + 0.04, String(tolerance));
  }
  assert.ok(deformShape(square, d, { tolerance: 0.1 })[0]!.length > deformShape(square, d, { tolerance: 1 })[0]!.length);
  assert.deepEqual(deformShape(square, none, { tolerance: 1 })[0], flatten(square, { tolerance: 0.5 })[0]);
});

test("une ligne ouverte le reste", () => {
  const line = deformShape(exactShape([polyline([[0, 0], [100, 0]])]), ripple(5), { tolerance: 0.1 })[0]!;
  near(line.at(-1)![0], 100);
  assert.ok(line.every((p, i) => i === 0 || p[0] > line[i - 1]![0]));
});

test("sous un étirement de 1, aucun point n'en rejoint un autre", () => {
  const next = random(81);
  for (let i = 0; i < 200; i++) {
    const w = () => ({ frequency: [next() * 0.1 - 0.05, next() * 0.1 - 0.05] as const, amplitude: next() * 2 - 1, phase: next() * 6 });
    const d: Deformation = { x: [w(), w()], y: [w()] };
    const k = strain(d);
    const [a, b]: Point[] = [[next() * 100, next() * 100], [next() * 100, next() * 100]] as [Point, Point];
    const [p, q] = [deformPoint(a!, d), deformPoint(b!, d)];
    const before = Math.hypot(a![0] - b![0], a![1] - b![1]);
    const after = Math.hypot(p[0] - q[0], p[1] - q[1]);
    assert.ok(after >= before * (1 - k) - 1e-9 && after <= before * (1 + k) + 1e-9);
  }
});

test("déformation invalide ou démesurée : refusée", () => {
  assert.throws(() => deformShape(square, ripple(NaN), { tolerance: 1 }), RangeError);
  assert.throws(() => deformShape(square, ripple(1e6, 1e3), { tolerance: 1e-6 }), RangeError);
  assert.throws(() => deformShape(square, ripple(1), { tolerance: 0 }), RangeError);
});

test("multiply enchaîne deux transformations, stretchOf mesure l'agrandissement", () => {
  const next = random(82);
  const m = () => Array.from({ length: 6 }, () => next() * 4 - 2) as unknown as Matrix;
  for (let i = 0; i < 50; i++) {
    const [a, b] = [m(), m()];
    const p: Point = [next(), next()];
    const [u, v] = [applyMatrix(multiply(a, b), p), applyMatrix(a, applyMatrix(b, p))];
    near(u[0], v[0]);
    near(u[1], v[1]);
    let best = 0;
    for (let k = 0; k < 3000; k++) {
      const t = (k / 3000) * Math.PI;
      best = Math.max(best, Math.hypot(a[0] * Math.cos(t) + a[2] * Math.sin(t), a[1] * Math.cos(t) + a[3] * Math.sin(t)));
    }
    near(stretchOf(a), best, 1e-4);
  }
});

test("calques : ordre, déformation puis transformation, formes composées", () => {
  const shape = composeShapes([square, ellipse([200, 50], 40)]);
  const lines = layerLines({ shape, transform: [2, 0, 0, 2, 10, 0], deformation: ripple(5) }, { tolerance: 0.1 });
  assert.equal(lines.length, 2);
  const box = boundsOf(lines)!;
  near(box.minX, 10, 0.2);
  near(box.maxX, 490, 0.2);
  assert.ok(box.minY < -9 && box.maxY > 209);
  const svg = layersToSvg([{ shape: square, fill: "red" }, { shape: square, stroke: { color: 'a"b', width: 2 }, opacity: 0.5 }], { tolerance: 0.1 });
  assert.match(svg, /fill="red".*fill="none" stroke="a&#34;b" stroke-width="2".* opacity="0.5"/);
  assert.match(svg, /viewBox="0 0 100 100"/);
  assert.match(layersToSvg([], { tolerance: 1 }), /viewBox="0 0 0 0"/);
});
