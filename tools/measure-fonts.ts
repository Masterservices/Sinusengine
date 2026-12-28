/* `npm run bench:fonts` : fidélité et taille des glyphes, par rapport aux contours exacts des polices. */
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { decodeOutline, encodeOutline, flatten } from "../packages/shape/src/index.ts";
import { distance, sampled } from "../packages/shape/test/helpers.ts";
import { FONTS, openFont } from "./open-font.ts";

console.log("| Police | Encodeur | Octets des tracés | Erreur médiane (% du corps) | Pire erreur (% du corps) |\n|---|---|---:|---:|---:|");
for (const { id, name, file } of FONTS) {
  const { font, path } = openFont(file);
  const em = font.unitsPerEm;
  for (const legacy of [true, false]) {
    let size = 0;
    const errors: number[] = [];
    for (let i = 0; i < font.glyphs.length; i++) {
      const glyph = path(i).filter((c) => c.segments.length > 1);
      if (glyph.length === 0) continue;
      const bytes = encodeOutline(glyph, { unit: 2 * em, tolerance: em / 1000, legacy });
      size += bytes.length;
      errors.push((100 * distance(flatten(decodeOutline(bytes, 2 * em), { tolerance: em / 10000 }), sampled(glyph, 12))) / em);
    }
    errors.sort((a, b) => a - b);
    console.log(`| ${name} | ${legacy ? "d'origine" : "vérifié"} | ${size} | ${errors[errors.length >> 1]!.toFixed(3)} | ${errors.at(-1)!.toFixed(3)} |`);
  }
}
console.log("\n| Fichier | Octets | Compressé (gzip) | WOFF d'origine |\n|---|---:|---:|---:|");
for (const { id, file } of FONTS) {
  const data = readFileSync(new URL(`../fonts/${id}.snf`, import.meta.url));
  console.log(`| \`${id}.snf\` | ${data.length} | ${gzipSync(data, { level: 9 }).length} | ${openFont(file).bytes.length} |`);
}
