import { ByteReader, ByteWriter } from "@sinus/core";
import { boundsOf, decodeOutline, encodeOutline, flatten } from "@sinus/shape";
import type { Box, PathContour, Point, WaveShape } from "@sinus/shape";

/*
 * Fichier de police : "SNF", version, puis les champs dans l'ordre de encodeFont.
 * Les longueurs sont en unités de la police, l'axe y vers le bas, la ligne de base à 0.
 */
const MAGIC = [0x53, 0x4e, 0x46] as const;
export const FONT_FORMAT_VERSION = 1;

export interface FontMetrics {
  readonly name: string;
  /** Licence et droits d'auteur de la police d'origine. */
  readonly license: string;
  readonly unitsPerEm: number;
  readonly ascender: number;
  /** Négatif : sous la ligne de base. */
  readonly descender: number;
  readonly lineGap: number;
  readonly xHeight: number;
  readonly capHeight: number;
}

export interface GlyphSource {
  readonly advance: number;
  readonly path: readonly PathContour[];
}

export interface FontSource extends FontMetrics {
  /** Le glyphe 0 sert aux caractères absents. */
  readonly glyphs: readonly GlyphSource[];
  /** Caractère Unicode vers numéro de glyphe. */
  readonly characters: ReadonlyMap<number, number>;
  /** Correction d'espacement entre deux glyphes. */
  kerning(left: number, right: number): number;
}

/** Convertit une police en ondes. `tolerance` est en part du corps (0,001 par défaut). */
export function encodeFont(source: FontSource, tolerance = 0.001): Uint8Array {
  const { glyphs, characters, unitsPerEm } = source;
  if (glyphs.length === 0) throw new RangeError("il faut au moins un glyphe");
  let unit = unitsPerEm;
  for (const g of glyphs) {
    for (const c of g.path) for (const v of [...c.start, ...c.segments.flat()]) unit = Math.max(unit, -v, v / 3);
  }
  unit = Math.ceil(unit);
  const out = new ByteWriter();
  const signed = (v: number) => out.varuint(v < 0 ? -2 * Math.round(v) - 1 : 2 * Math.round(v));
  const text = (v: string) => {
    const bytes = new TextEncoder().encode(v);
    out.varuint(bytes.length);
    out.bytes(bytes);
  };
  for (const byte of [...MAGIC, FONT_FORMAT_VERSION]) out.u8(byte);
  text(source.name);
  text(source.license);
  out.varuint(unitsPerEm);
  out.varuint(unit);
  for (const v of [source.ascender, source.descender, source.lineGap, source.xHeight, source.capHeight]) signed(v);

  out.varuint(glyphs.length);
  for (const g of glyphs) {
    const outline = encodeOutline(g.path, { unit, tolerance: tolerance * unitsPerEm });
    out.varuint(Math.round(g.advance));
    out.varuint(outline.length);
    out.bytes(outline);
  }

  out.varuint(characters.size);
  let previous = 0;
  for (const [code, glyph] of [...characters].sort((a, b) => a[0] - b[0])) {
    if (!glyphs[glyph]) throw new RangeError(`glyphe ${glyph} inexistant`);
    out.varuint(code - previous);
    out.varuint(glyph);
    previous = code;
  }

  // Les glyphes au même comportement partagent une classe : la table devient petite.
  const table = glyphs.map((_, left) => glyphs.map((_, right) => Math.round(source.kerning(left, right))));
  const rows = classes(table);
  const columns = classes(glyphs.map((_, right) => rows.first.map((left) => table[left]![right]!)));
  for (const group of [rows, columns]) {
    out.varuint(group.first.length);
    for (const c of group.of) out.varuint(c);
  }
  for (const left of rows.first) for (const right of columns.first) signed(table[left]![right]!);
  return out.finish();
}

function classes(rows: readonly (readonly number[])[]): { of: number[]; first: number[] } {
  const seen = new Map<string, number>();
  const first: number[] = [];
  const of = rows.map((row, i) => {
    const key = row.join();
    let id = seen.get(key);
    if (id === undefined) {
      seen.set(key, (id = first.length));
      first.push(i);
    }
    return id;
  });
  return { of, first };
}

export interface Glyph {
  /** Numéro du glyphe dans la police. */
  readonly id: number;
  readonly advance: number;
  readonly shape: WaveShape;
  /** null pour un glyphe sans tracé, comme l'espace. */
  readonly bounds: Box | null;
  /** Départ et fin sur la ligne de base, milieu du haut et du bas du tracé. */
  readonly anchors: { readonly start: Point; readonly end: Point; readonly top: Point; readonly bottom: Point };
}

export class SinusFont {
  readonly metrics: FontMetrics;
  /** Nombre de glyphes. */
  readonly size: number;
  readonly #advances: number[] = [];
  readonly #outlines: Uint8Array[] = [];
  readonly #unit: number;
  readonly #characters = new Map<number, number>();
  readonly #kerning: { readonly left: number[]; readonly right: number[]; readonly width: number; readonly values: number[] };
  readonly #glyphs = new Map<number, Glyph>();

  /** Lit un fichier de encodeFont. Les glyphes ne sont décodés qu'à la demande. */
  constructor(data: Uint8Array) {
    const input = new ByteReader(data);
    const signed = () => {
      const v = input.varuint();
      return v % 2 ? -(v + 1) / 2 : v / 2;
    };
    const text = () => new TextDecoder().decode(input.bytes(input.varuint()));
    for (const byte of MAGIC) if (input.u8() !== byte) throw new RangeError("ce n'est pas une police Sinus");
    const version = input.u8();
    if (version !== FONT_FORMAT_VERSION) throw new RangeError(`version ${version} des polices Sinus non prise en charge`);
    const [name, license] = [text(), text()];
    const unitsPerEm = input.varuint();
    this.#unit = input.varuint();
    if (unitsPerEm === 0 || this.#unit === 0) throw new RangeError("unité de police invalide");
    this.metrics = {
      name, license, unitsPerEm,
      ascender: signed(), descender: signed(), lineGap: signed(), xHeight: signed(), capHeight: signed(),
    };
    this.size = input.varuint();
    if (this.size === 0) throw new RangeError("police sans glyphe");
    for (let i = 0; i < this.size; i++) {
      this.#advances.push(input.varuint());
      this.#outlines.push(input.bytes(input.varuint()));
    }
    for (let left = input.varuint(), code = 0; left > 0; left--) {
      code += input.varuint();
      this.#characters.set(code, checked(input.varuint(), this.size));
    }
    const group = () => {
      const count = input.varuint();
      return { count, of: Array.from({ length: this.size }, () => checked(input.varuint(), count)) };
    };
    const [left, right] = [group(), group()];
    if (left.count * right.count > input.remaining) throw new RangeError("données Sinus tronquées");
    const values = Array.from({ length: left.count * right.count }, signed);
    this.#kerning = { left: left.of, right: right.of, width: right.count, values };
    if (input.remaining > 0) throw new RangeError("octets en trop après la police");
  }

  /** Numéro du glyphe d'un caractère Unicode, ou null s'il est absent. */
  find(code: number): number | null {
    return this.#characters.get(code) ?? null;
  }

  advance(id: number): number {
    return this.#advances[checked(id, this.size)]!;
  }

  kerning(left: number, right: number): number {
    const k = this.#kerning;
    return k.values[k.left[checked(left, this.size)]! * k.width + k.right[checked(right, this.size)]!]!;
  }

  glyph(id: number): Glyph {
    let glyph = this.#glyphs.get(checked(id, this.size));
    if (!glyph) {
      const advance = this.#advances[id]!;
      const shape = decodeOutline(this.#outlines[id]!, this.#unit);
      const bounds = boundsOf(flatten(shape, { tolerance: this.metrics.unitsPerEm / 2000 }));
      const middle = bounds ? (bounds.minX + bounds.maxX) / 2 : advance / 2;
      const anchors = {
        start: [0, 0], end: [advance, 0],
        top: [middle, bounds?.minY ?? 0], bottom: [middle, bounds?.maxY ?? 0],
      } as const;
      this.#glyphs.set(id, (glyph = { id, advance, shape, bounds, anchors }));
    }
    return glyph;
  }

  /** Caractères du texte que la police ne sait pas dessiner. */
  missing(text: string): string[] {
    return [...new Set(text.normalize("NFC"))].filter((c) => !/[\p{Z}\p{C}]/u.test(c) && this.find(c.codePointAt(0)!) === null);
  }
}

function checked(value: number, limit: number): number {
  if (!(value >= 0 && value < limit)) throw new RangeError("numéro hors limites dans la police");
  return value;
}
