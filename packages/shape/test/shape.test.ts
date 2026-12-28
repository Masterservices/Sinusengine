import assert from "node:assert/strict";
import { test } from "node:test";
import { sample } from "@sinus/core";
import { FONTS, openFont } from "../../../tools/open-font.ts";
import { random } from "../../core/test/helpers.ts";
import {
  arcSignal, composeShapes, decodeOutline, decodeShape, ellipse, encodeOutline, encodeShape, fitShape, flatten,
  limitHarmonics, pointAt, polygon, shapeBounds, shapeFromPath, shapeToSvg, transformShape,
} from "../src/index.ts";
import type { PathContour, Point, Segment } from "../src/index.ts";
import { distance, loadLegacy, sampled } from "./helpers.ts";

const legacy = loadLegacy();
const near = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} au lieu de ${b}`);
const visible = (path: PathContour[]) => path.filter((c) => c.segments.flat().some((v, i) => Math.abs(v - c.start[i % 2]!) > 1e-9));
const square = polygon([[0, 0], [100, 0], [100, 100], [0, 100]]);
const letters = [..."OSCLETgéàç&@8Qß«"];
const fonts = FONTS.map((f) => ({ ...f, ...openFont(f.file) }));

function randomPath(next: () => number): PathContour[] {
  const v = () => next() * 1000;
  return Array.from({ length: 1 + Math.floor(next() * 3) }, () => ({
    start: [v(), v()] as Point,
    closed: next() < 0.7,
    segments: Array.from({ length: Math.floor(next() * 6) }, (): Segment => (next() < 0.4 ? [v(), v()] : [v(), v(), v(), v(), v(), v()])),
  }));
}

test("l'encodeur produit les mêmes octets que l'original : glyphes", () => {
  for (const { font, path } of fonts) {
    for (let i = 0; i < font.glyphs.length; i++) {
      // L'original refuse les coordonnées hors de [-1, 3] en silence : on décale le glyphe dans la zone sûre.
      const shifted = path(i).map((c) => ({ ...c, start: move(c.start), segments: c.segments.map(move) }));
      for (const eps of [0.002, 0.0005]) {
        assert.deepEqual(encodeOutline(shifted, { unit: 4096, tolerance: eps * 4096, legacy: true }), legacy.outline(shifted, 4096, eps), `glyphe ${i}`);
      }
    }
  }
});
const move = <S extends readonly number[]>(s: S): S => s.map((v) => v + 1024) as unknown as S;

test("l'encodeur produit les mêmes octets que l'original : tracés au hasard", () => {
  const next = random(30);
  for (let i = 0; i < 300; i++) {
    const path = randomPath(next);
    const eps = 10 ** (-1.5 - 2 * next());
    assert.deepEqual(encodeOutline(path, { unit: 1000, tolerance: eps * 1000, legacy: true }), legacy.outline(path, 1000, eps), `tracé ${i}`);
  }
});

test("le décodeur dessine comme l'original", () => {
  for (const { font, path } of fonts) {
    for (const ch of letters) {
      const glyph = path(font.charToGlyphIndex(ch)).map((c) => ({ ...c, start: move(c.start), segments: c.segments.map(move) }));
      const old = legacy.draw(legacy.encode(glyph, 4096, 0.001), 4096);
      const shape = decodeOutline(encodeOutline(glyph, { unit: 4096, tolerance: 4.096, legacy: true }), 4096);
      assert.ok(distance(flatten(shape, { tolerance: 0.05 }), old) < 0.6, ch);
    }
  }
});

test("un glyphe reconstruit reste fidèle à la police", () => {
  for (const { font, path } of fonts) {
    const em = font.unitsPerEm;
    for (const ch of letters) {
      const glyph = visible(path(font.charToGlyphIndex(ch)));
      const shape = decodeOutline(encodeOutline(glyph, { unit: em, tolerance: em / 1000 }), em);
      const error = distance(flatten(shape, { tolerance: em / 10000 }), sampled(glyph, 12)) / em;
      assert.ok(error < 0.0018, `${ch} : ${(error * 100).toFixed(3)} % du corps`);
    }
  }
});

test("les angles et les extrémités sont conservés", () => {
  const [line] = flatten(shapeFromPath([square]), { tolerance: 0.1 });
  for (const corner of [[0, 0], [100, 0], [100, 100], [0, 100]]) {
    assert.ok(line!.some((p) => Math.hypot(p[0] - corner[0]!, p[1] - corner[1]!) < 0.01));
  }
});

test("un arc est une somme d'ondes du Core", () => {
  const next = random(31);
  const arc = { x: Array.from({ length: 9 }, next), y: Array.from({ length: 5 }, next) };
  const contour = { kind: "arcs", closed: false, arcs: [arc] } as const;
  for (let t = 0; t <= 1; t += 0.05) {
    const [x, y] = pointAt(contour, t);
    near(x, sample(arcSignal(arc.x), t));
    near(y, sample(arcSignal(arc.y), t));
  }
});

test("flatten respecte sa tolérance", () => {
  const { path, font } = fonts[0]!;
  const shape = shapeFromPath(visible(path(font.charToGlyphIndex("&"))));
  const fine = flatten(composeShapes([shape, ellipse([500, 0], 300, 100)]), { tolerance: 0.002 });
  for (const tolerance of [5, 1, 0.2]) {
    assert.ok(distance(flatten(composeShapes([shape, ellipse([500, 0], 300, 100)]), { tolerance }), fine) <= tolerance + 0.004);
  }
});

test("transformShape agit sur la courbe elle-même", () => {
  const { path, font } = fonts[0]!;
  const shape = composeShapes([shapeFromPath(path(font.charToGlyphIndex("R"))), ellipse([10, 20], 5)]);
  const m = [1.2, 0.3, -0.4, 0.9, 50, -7] as const;
  const moved = transformShape(shape, m);
  shape.contours.forEach((c, i) => {
    for (let t = 0; t < 1; t += 0.07) {
      const [x, y] = pointAt(c, t);
      const [u, v] = pointAt(moved.contours[i]!, t);
      near(u, m[0] * x + m[2] * y + m[4], 1e-8);
      near(v, m[1] * x + m[3] * y + m[5], 1e-8);
    }
  });
});

test("limitHarmonics garde les extrémités et converge vers la forme", () => {
  const { path, font } = fonts[0]!;
  const shape = shapeFromPath(visible(path(font.charToGlyphIndex("S"))));
  const full = flatten(shape, { tolerance: 0.1 });
  const errors = [0, 2, 4, 15].map((n) => distance(flatten(limitHarmonics(shape, n), { tolerance: 0.1 }), full));
  assert.ok(errors[0]! > errors[1]! && errors[1]! > errors[2]! && errors[3]! < 1e-9, errors.join());
  const [a, b] = [shape, limitHarmonics(shape, 0)].map((s) => pointAt(s.contours[0]!, 0));
  near(a![0], b![0]);
  near(a![1], b![1]);
});

test("fitShape cadre sans déformer", () => {
  const box = shapeBounds(fitShape(ellipse([7, 7], 20, 10), { minX: 0, minY: 0, maxX: 100, maxY: 100 }, 0.001), 0.001)!;
  [[box.minX, 0], [box.maxX, 100], [box.minY, 25], [box.maxY, 75]].forEach(([a, b]) => near(a!, b!, 0.02));
  assert.equal(shapeBounds({ contours: [] }, 1), null);
});

test("shapeToSvg écrit un document et échappe la couleur", () => {
  const svg = shapeToSvg(shapeFromPath([square]), { tolerance: 0.1, decimals: 0, fill: '"><script>' });
  assert.match(svg, /d="M0 0L100 0L100 100L0 100L0 0Z"/);
  assert.ok(!svg.includes("<script>"));
});

test("arguments invalides et données abîmées lèvent une RangeError", () => {
  assert.throws(() => encodeOutline([square], { unit: 10, tolerance: 1 }), RangeError);
  assert.throws(() => encodeOutline([square], { unit: 100, tolerance: 0 }), RangeError);
  assert.throws(() => encodeShape([polygon([[0, 0], [NaN, 0], [1, 1]])]), RangeError);
  assert.deepEqual(decodeShape(encodeShape([])), { contours: [] });
  const { path, font } = fonts[0]!;
  const good = encodeShape(path(font.charToGlyphIndex("o")));
  for (let n = 0; n < good.length; n++) assert.throws(() => decodeShape(good.subarray(0, n)), RangeError);
  const next = random(32);
  for (let i = 0; i < 3000; i++) {
    const bad = good.slice();
    bad[Math.floor(next() * bad.length)] = Math.floor(next() * 256);
    try {
      flatten(decodeShape(bad), { tolerance: 1 });
    } catch (error) {
      assert.ok(error instanceof RangeError, String(error));
    }
  }
});
