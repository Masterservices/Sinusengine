import assert from "node:assert/strict";
import { test } from "node:test";
import { applyMatrix, deformPoint, exactShape, layerLines, polygon } from "@sinus/shape";
import type { Point } from "@sinus/shape";
import { random } from "../../core/test/helpers.ts";
import { animateLayer, clockAt, combinedPose, poseAt, trackAt, transition } from "../src/index.ts";
import type { Motion } from "../src/index.ts";

const near = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} au lieu de ${b}`);
const nearPoint = (a: Point, b: Point, e?: number) => { near(a[0], b[0], e); near(a[1], b[1], e); };
const swing = (amplitude: number, frequency = 1, phase = 0) => ({ waves: [{ frequency, amplitude, phase }] });
const place = (m: Motion, t: number, p: Point) => applyMatrix(poseAt(m, t).transform, p);

const FULL: Motion = {
  x: { ...swing(20, 0.5), slope: 3 }, y: swing(5, 1, 1), rotation: swing(0.3, 0.25), scaleX: { ...swing(0.1), offset: 1 }, scaleY: 1.5, pivot: [50, 50],
  deformation: { x: [], y: [{ frequency: [0.02, 0], amplitude: 4, phase: 0, rate: 0.7 }], strength: { ...swing(0.5, 0.1), offset: 1 } },
};

test("position, rotation, échelle et point fixe", () => {
  nearPoint(place({}, 3, [7, 8]), [7, 8]);
  nearPoint(place({ x: swing(10), y: 4 }, 0.25, [1, 1]), [11, 5]);
  nearPoint(place({ rotation: Math.PI / 2 }, 0, [1, 0]), [0, 1]);
  nearPoint(place({ rotation: Math.PI / 2, pivot: [1, 1] }, 0, [2, 1]), [1, 2]);
  nearPoint(place({ scaleX: 2, scaleY: 3, pivot: [1, 1] }, 0, [2, 2]), [3, 4]);
  nearPoint(place({ rotation: { waves: [], slope: 2 * Math.PI } }, 1.25, [1, 0]), [0, 1]);
});

test("transition : départ et arrivée exacts, sans à-coup", () => {
  const track = transition(10, 30, 2);
  near(trackAt(track, 0), 10);
  near(trackAt(track, 1), 20);
  near(trackAt(track, 2), 30);
  near((trackAt(track, 1e-6) - 10) / 1e-6, 0, 1e-3);
  assert.throws(() => transition(0, 1, 0), RangeError);
});

test("horloges : once, loop, alternate, départ et vitesse", () => {
  const at = (mode: "once" | "loop" | "alternate", t: number) => clockAt({ duration: 2, mode }, t);
  assert.deepEqual([-1, 0, 1, 2, 3].map((t) => at("once", t)), [0, 0, 1, 2, 2]);
  assert.deepEqual([1, 2, 3, 5].map((t) => at("loop", t)), [1, 0, 1, 1]);
  assert.deepEqual([1, 2, 3, 4, 5].map((t) => at("alternate", t)), [1, 2, 1, 0, 1]);
  assert.equal(clockAt({ start: 3, speed: 2 }, 5), 4);
  for (const bad of [{ speed: 0 }, { speed: NaN }, { duration: 0 }, { start: Infinity }]) assert.throws(() => clockAt(bad, 1), RangeError);
});

test("synchronisation : une même horloge garde les mouvements ensemble", () => {
  const clock = { start: 1, speed: 1.7, duration: 3, mode: "loop" } as const;
  const [a, b]: Motion[] = [{ x: swing(10), clock }, { y: swing(10), clock }] as [Motion, Motion];
  for (let t = 0; t < 20; t += 0.13) near(poseAt(a!, t).transform[4], poseAt(b!, t).transform[5]);
});

test("reproductible : ordre des appels, copie JSON et retour en arrière ne changent aucun bit", () => {
  const times = Array.from({ length: 200 }, (_, i) => i * 0.37);
  const forward = times.map((t) => poseAt(FULL, t));
  const copy: Motion = JSON.parse(JSON.stringify(FULL));
  assert.deepEqual([...times].reverse().map((t) => poseAt(copy, t)).reverse(), forward);
});

test("continu : un petit pas de temps donne un petit déplacement", () => {
  const move = (t: number, p: Point) => { const s = poseAt(FULL, t); return applyMatrix(s.transform, deformPoint(p, s.deformation)); };
  const next = random(90);
  for (let i = 0; i < 500; i++) {
    const [t, p]: [number, Point] = [next() * 50, [next() * 100, next() * 100]];
    const [a, b] = [move(t, p), move(t + 1e-4, p)];
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05);
  }
});

test("une onde qui avance revient à sa place après un cycle, même très tard", () => {
  const m: Motion = { deformation: { x: [], y: [{ frequency: [0.02, 0], amplitude: 4, phase: 0.3, rate: 0.5 }] } };
  const y = (t: number) => deformPoint([13, 0], poseAt(m, t).deformation)[1];
  near(y(0), y(2));
  near(y(0.25), y(1e6 + 0.25), 1e-9);
  assert.ok(Math.abs(y(0) - y(1)) > 1);
});

test("plusieurs mouvements : le premier est le plus proche de la forme", () => {
  const [spin, shift]: Motion[] = [{ rotation: Math.PI / 2 }, { x: 10 }] as [Motion, Motion];
  nearPoint(applyMatrix(combinedPose([spin!, shift!], 0).transform, [1, 0]), [10, 1]);
  nearPoint(applyMatrix(combinedPose([shift!, spin!], 0).transform, [1, 0]), [0, 11]);
  assert.equal(combinedPose([FULL, FULL], 1).deformation.y.length, 2);
  assert.deepEqual(combinedPose([], 5).transform, [1, 0, 0, 1, 0, 0]);
});

test("animer un calque garde son aspect et part de sa transformation", () => {
  const layer = { shape: exactShape([polygon([[0, 0], [1, 0], [0, 1]])]), fill: "red", transform: [2, 0, 0, 2, 0, 0] as const };
  const moved = animateLayer(layer, [{ x: 5 }], 0);
  assert.equal(moved.fill, "red");
  nearPoint(layerLines(moved, { tolerance: 0.1 })[0]![0]!, [5, 0]);
  assert.deepEqual(layer.transform, [2, 0, 0, 2, 0, 0]);
  assert.throws(() => poseAt({}, NaN), RangeError);
});
