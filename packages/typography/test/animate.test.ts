/* Les méthodes rapides contre celles d'origine, recopiées ici telles qu'au commit 82bd262. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { GlyphOutlines, SinusFont, STYLES } from "@sinus/typography";
import type { TextStyle } from "@sinus/typography";

const FONTS = ["literata", "inter"].map((name) => new SinusFont(readFileSync(new URL(`../../../fonts/${name}.snf`, import.meta.url))));
const STRONG: TextStyle = { ...STYLES.natural, undulation: { amplitude: 0.05, frequency: 1.5, phase: 0.7 } };
const CASES: [string, TextStyle][] = [...Object.entries(STYLES), ["onde forte", STRONG]];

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
