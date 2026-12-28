/* Le texte des tracés contre la méthode d'origine, recopiée ici telle qu'au commit 82bd262. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { pointsToPathData, polylinesToPathData } from "@sinus/shape";
import type { Point, Polyline } from "@sinus/shape";

/** Texte d'un tracé, méthode d'origine. */
function originalPath(lines: readonly Polyline[], closed: (index: number) => boolean = () => true, decimals = 2): string {
  const number = (v: number) => String(Number(v.toFixed(decimals)) + 0);
  return lines.map((line, i) => (line.length ? "M" + line.map((p) => `${number(p[0])} ${number(p[1])}`).join("L") + (closed(i) ? "Z" : "") : "")).join("");
}

test("1c : le texte d'un tracé est exactement celui d'origine", () => {
  // Égalités et presque-égalités : là où une multiplication arrondirait autrement que toFixed.
  const values = [0, -0, 0.005, -0.005, 1.005, 8.345, 1.45, 2.675, -1.005, 0.015, 1e-9, -1e-9, 123456.785, 9999999.995, 1e9 + 0.125, -5e12 / 3, 1e21, NaN, Infinity];
  for (let i = -3000; i < 3000; i++) values.push(i / 200, i / 200 + 1e-10, i / 200 - 1e-13, i / 7, Math.sin(i) * 800);
  const line = values.map((v, i): Point => [v, values[values.length - 1 - i]!]);
  for (const decimals of [0, 1, 2, 3, 6]) {
    const lines = [line, [], [[1, 2], [3, 4]] as Point[]];
    assert.equal(polylinesToPathData(lines, (i) => i !== 0, decimals), originalPath(lines, (i) => i !== 0, decimals));
    const ends = [line.length, line.length, line.length + 2];
    assert.equal(pointsToPathData(lines.flat(2), ends, decimals), originalPath(lines, () => true, decimals));
  }
});
