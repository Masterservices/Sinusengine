import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Point } from "@sinus/shape";
import { blank, changedPixels, decodePng, encodePng, fill, matchImage } from "../../../tools/images.ts";
import type { Image } from "../../../tools/images.ts";
import { CanvasTextRenderer, GlyphOutlines, layoutText, SinusFont, STYLES } from "../src/index.ts";
import type { LayoutOptions, StyleName, TextStyle } from "../src/index.ts";

const FOLDER = new URL("images/", import.meta.url);
const fonts = ["literata", "inter"].map((id) => ({ id, font: new SinusFont(readFileSync(new URL(`../../../fonts/${id}.snf`, import.meta.url))) }));
const TEXT = "Où ça ? L’œuf naïf,\nThé « fin » à 12,50 € !";

/** Le strict nécessaire d'un canvas : le vrai CanvasTextRenderer dessine dedans. */
class FakePath {
  readonly lines: Point[][] = [];
  moveTo(x: number, y: number) { this.lines.push([[x, y]]); }
  lineTo(x: number, y: number) { this.lines.at(-1)!.push([x, y]); }
  closePath() {}
}
Object.assign(globalThis, { Path2D: FakePath });

function fakeContext(image: Image) {
  let m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
  return {
    getTransform: () => m,
    setTransform(...v: unknown[]) {
      if (v.length === 1) m = v[0] as typeof m;
      else [m.a, m.b, m.c, m.d, m.e, m.f] = (m = { ...m }, v as [number, number, number, number, number, number]);
    },
    fill: (path: FakePath) => fill(image, path.lines.map((l) => l.map(([x, y]): Point => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]))),
  } as unknown as CanvasRenderingContext2D;
}

function draw(font: SinusFont, style: TextStyle, text = TEXT, options: Partial<LayoutOptions> = {}): Image {
  const layout = layoutText(font, text, { size: 32, style, ...options });
  const image = blank(Math.ceil(Math.min(layout.width, options.width ?? Infinity)) + 16, Math.ceil(layout.height));
  new CanvasTextRenderer(new GlyphOutlines(font, style)).draw(fakeContext(image), layout, 8, 0);
  return image;
}

for (const { id, font } of fonts) {
  for (const name of Object.keys(STYLES) as StyleName[]) {
    test(`image : ${id}, ${name}`, () => matchImage(FOLDER, `${id}-${name}`, draw(font, STYLES[name])));
  }
}

test("image : ligatures", () => {
  matchImage(FOLDER, "literata-ligatures", draw(fonts[0]!.font, STYLES.reading, "Thé fin, bœuf, affluent,\nefficace, à l’affût", { ligatures: true }));
});

test("image : paragraphe justifié", () => {
  const text = "Le soleil se lève sur la mer. L’élève note : « 3 vagues, 2 oiseaux » ; puis il s’endort sur le sable tiède.";
  matchImage(FOLDER, "literata-paragraph", draw(fonts[0]!.font, STYLES.reading, text, { size: 18, width: 260, align: "justify" }));
});

test("image : une étape d'animation", () => {
  const { undulation } = STYLES.natural;
  matchImage(FOLDER, "literata-phase-2", draw(fonts[0]!.font, { ...STYLES.natural, undulation: { ...undulation, phase: 2 } }));
});

test("la comparaison voit un petit défaut et ignore un arrondi", () => {
  const { font } = fonts[0]!;
  const good = draw(font, STYLES.reading);
  assert.equal(changedPixels(good, decodePng(encodePng(good))), 0);
  const nudge = (d: number) => draw(font, { ...STYLES.reading, slant: d });
  assert.equal(changedPixels(good, nudge(1e-6)), 0);
  assert.ok(changedPixels(good, nudge(0.01)) > 100);
  const [exact, simple] = [draw(font, STYLES.reading, "e"), draw(font, { ...STYLES.reading, harmonics: 1 }, "e")];
  assert.ok(changedPixels(exact, simple) > 5);
});

test("le remplissage suit la règle « nonzero » et couvre la bonne surface", () => {
  const square = (x: number, y: number, s: number, turn = 1): Point[] => {
    const p: Point[] = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
    return turn > 0 ? p : p.reverse();
  };
  const ink = (lines: Point[][]) => {
    const image = blank(20, 20);
    fill(image, lines);
    return image.pixels.reduce((sum, v) => sum + (255 - v) / 255, 0);
  };
  assert.ok(Math.abs(ink([square(2.3, 3.5, 10)]) - 100) < 0.5);
  assert.ok(Math.abs(ink([square(2, 2, 10), square(4, 4, 6, -1)]) - 64) < 0.5);
  assert.ok(Math.abs(ink([square(2, 2, 10), square(4, 4, 6)]) - 100) < 0.5);
  assert.ok(Math.abs(ink([square(-5, -5, 10)]) - 25) < 0.5);
});
