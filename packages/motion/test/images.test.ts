import assert from "node:assert/strict";
import { test } from "node:test";
import { layerLines } from "@sinus/shape";
import { HEIGHT, scene, WIDTH } from "../../../apps/motion/src/scene.ts";
import { blank, fill, matchImage } from "../../../tools/images.ts";
import type { Image } from "../../../tools/images.ts";

const SCALE = 0.6;

function draw(t: number): Image {
  const image = blank(WIDTH * SCALE, HEIGHT * SCALE);
  for (const layer of scene(t)) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(layer.fill!.slice(i, i + 2), 16)) as [number, number, number];
    const lines = layerLines({ ...layer, transform: (layer.transform ?? [1, 0, 0, 1, 0, 0]).map((v) => v * SCALE) as never }, { tolerance: 0.1 });
    fill(image, lines, Math.round(0.3 * r + 0.59 * g + 0.11 * b));
  }
  return image;
}

for (const t of [0, 1.2, 3.4]) test(`image : scène à ${t} s`, () => matchImage(new URL("images/", import.meta.url), `scene-${t}`, draw(t)));

test("le bateau reste posé sur la houle", () => {
  for (let t = 0; t < 30; t += 0.7) {
    const boat = scene(t)[8]!.transform!;
    const sea = scene(t).at(-1)!.deformation!.y[0]!;
    const water = sea.amplitude * Math.sin(2 * Math.PI * sea.frequency[0] * boat[4] + sea.phase);
    assert.ok(Math.abs(boat[5] - 288 - water) < 1e-9);
    // Même pente que l'eau : rotation = dérivée de l'onde.
    const slope = sea.amplitude * 2 * Math.PI * sea.frequency[0] * Math.cos(2 * Math.PI * sea.frequency[0] * boat[4] + sea.phase);
    assert.ok(Math.abs(Math.atan2(boat[1], boat[0]) - slope) < 1e-9);
  }
});
