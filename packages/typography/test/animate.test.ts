/* Les méthodes rapides contre celles d'origine, recopiées ici telles qu'au commit 82bd262. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Point, Polyline } from "@sinus/shape";
import { AnimatedText, GlyphOutlines, layoutText, SinusFont, STYLES } from "@sinus/typography";
import type { TextLayout, TextStyle } from "@sinus/typography";

const FONTS = ["literata", "inter"].map((name) => new SinusFont(readFileSync(new URL(`../../../fonts/${name}.snf`, import.meta.url))));
const PHRASE = "Le soleil se lève sur la mer, et la mer lui répond doucement.";
const STRONG: TextStyle = { ...STYLES.natural, undulation: { amplitude: 0.05, frequency: 1.5, phase: 0.7 } };
const CASES: [string, TextStyle][] = [...Object.entries(STYLES), ["onde forte", STRONG]];

/** Texte d'un tracé, méthode d'origine. */
function originalPath(lines: readonly Polyline[], closed: (index: number) => boolean = () => true, decimals = 2): string {
  const number = (v: number) => String(Number(v.toFixed(decimals)) + 0);
  return lines.map((line, i) => (line.length ? "M" + line.map((p) => `${number(p[0])} ${number(p[1])}`).join("L") + (closed(i) ? "Z" : "") : "")).join("");
}
/** Une image, méthode d'origine : tout est refait. */
function originalLines(font: SinusFont, style: TextStyle, layout: TextLayout, phase: number, tolerance: number): Polyline[] {
  const { undulation } = style;
  const outlines = new GlyphOutlines(font, undulation ? { ...style, undulation: { ...undulation, phase } } : style);
  return layout.lines.flatMap((line) => line.glyphs.flatMap((g) =>
    outlines.get(g.glyph, g.start, tolerance).map((l) => l.map((p): Point => [p[0] * layout.size + g.x, p[1] * layout.size + line.y]))));
}

test("1a : garder les contours donne exactement les mêmes points", () => {
  for (const font of FONTS) for (const [name, style] of CASES) {
    const outlines = new GlyphOutlines(font, style);
    for (const phase of [0, 0.3, 2, 7.7]) {
      const moved = outlines.withPhase(phase);
      const fresh = new GlyphOutlines(font, style.undulation ? { ...style, undulation: { ...style.undulation, phase } } : style);
      for (const c of "Sgé&") assert.deepEqual(moved.get(font.find(c.codePointAt(0)!)!, 2), fresh.get(font.find(c.codePointAt(0)!)!, 2), name);
    }
  }
});

test("1a : les contours ne sont calculés qu'une fois pour toute l'animation", () => {
  const outlines = new GlyphOutlines(FONTS[0]!, STYLES.natural);
  const first = outlines.withPhase(1).still(40);
  assert.equal(outlines.withPhase(2).still(40), first);
  assert.equal(outlines.withPhase(3).withPhase(4).still(40), first);
});

test("1b et 1c : 200 instants, deux polices, tous les styles", () => {
  let worst = 0;
  for (const font of FONTS) for (const [name, style] of CASES) {
    const layout = layoutText(font, "Où ? L’œuf « Sinus » affluent.", { size: 60, width: 500, style });
    const animated = new AnimatedText(new GlyphOutlines(font, style), layout, 0.0015);
    for (let i = 0; i < 200; i++) {
      const phase = i * 0.0511 * (i % 7 === 0 ? 40 : 1);
      const expected = originalLines(font, style, layout, phase, 0.0015);
      const points = animated.points(phase);
      const flat = expected.flat(2);
      assert.equal(points.length, flat.length);
      for (let k = 0; k < flat.length; k++) worst = Math.max(worst, Math.abs(points[k]! - flat[k]!));
      assert.equal(animated.pathData(phase), originalPath(expected), `${font.metrics.name}, ${name}, instant ${i}`);
    }
  }
  // En pixels, pour des lettres de 60 pixels : l'arrondi du dernier chiffre, rien d'autre.
  assert.ok(worst < 1e-12, `écart ${worst}`);
});

test("la phase du style sert par défaut, et un texte vide reste vide", () => {
  const layout = layoutText(FONTS[0]!, PHRASE, { size: 60, width: 780, style: STRONG });
  const outlines = new GlyphOutlines(FONTS[0]!, STRONG);
  assert.equal(new AnimatedText(outlines, layout).pathData(), originalPath(originalLines(FONTS[0]!, STRONG, layout, 0.7, 0.0005)));
  assert.equal(new AnimatedText(outlines, layoutText(FONTS[0]!, " ", { size: 60, style: STRONG })).pathData(), "");
});
