/* Convertit les polices libres en ondes : `npm run fonts` écrit fonts/*.snf. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { encodeFont } from "../packages/typography/src/index.ts";
import { FONTS, openFont } from "./open-font.ts";

const require = createRequire(import.meta.url);
const out = new URL("../fonts/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
for (const { id, name, file } of FONTS) {
  const { font, bytes, path } = openFont(file);
  const license = readFileSync(join(dirname(dirname(require.resolve(file))), "LICENSE"), "utf8");
  const ids = Array.from({ length: font.glyphs.length }, (_, i) => i);
  // Seuls les glyphes reliés à un caractère servent ; les autres variantes ne sont pas emportées.
  const wanted = Object.entries<number>(font.tables.cmap.glyphIndexMap).map(([c, g]) => [Number(c), Number(g)] as const);
  const kept = [0, ...ids.filter((i) => i > 0 && wanted.some(([, g]) => g === i))];
  const place = new Map(kept.map((g, i) => [g, i]));
  const { hhea, os2 } = font.tables;
  const data = encodeFont({
    name,
    license: license.split("\n")[0]!.trim() + " — SIL Open Font License 1.1",
    unitsPerEm: font.unitsPerEm,
    ascender: hhea.ascender, descender: hhea.descender, lineGap: hhea.lineGap,
    xHeight: os2.sxHeight, capHeight: os2.sCapHeight,
    glyphs: kept.map((g) => ({ advance: font.glyphs.get(g).advanceWidth, path: path(g) })),
    characters: new Map(wanted.map(([c, g]) => [c, place.get(g)!])),
    kerning: (a, b) => font.getKerningValue(font.glyphs.get(kept[a]!), font.glyphs.get(kept[b]!)),
  });
  writeFileSync(join(out, `${id}.snf`), data);
  writeFileSync(join(out, `${id}-LICENSE.txt`), license);
  console.log(`${name} : ${kept.length} glyphes, ${data.length} octets (WOFF d'origine : ${bytes.length})`);
}
