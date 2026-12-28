import { ByteReader, ByteWriter } from "@sinus/core";
import { boundsOf, decodeOutline, encodeOutline, flatten } from "@sinus/shape";
import type { Box, PathContour, Point, WaveShape } from "@sinus/shape";

/*
 * Fichier de police : "SNF", version, puis les champs dans l'ordre de encodeFont.
 * La version 2 ajoute les ligatures à la fin ; une police sans ligature reste écrite en version 1.
 * Les longueurs sont en unités de la police, l'axe y vers le bas, la ligne de base à 0.
 */
const MAGIC = [0x53, 0x4e, 0x46] as const;
/** Version la plus récente que ce code sait lire. */
export const FONT_FORMAT_VERSION = 2;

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
  readonly ligatures?: readonly Ligature[];
}

/** Suite de glyphes que la police remplace par un seul dessin, comme « f » puis « i ». */
export interface Ligature {
  readonly glyphs: readonly number[];
  readonly result: number;
}

/** Convertit une police en ondes. `tolerance` est en part du corps (0,001 par défaut). */
export function encodeFont(source: FontSource, tolerance = 0.001): Uint8Array {
  const { glyphs, characters, unitsPerEm, ligatures = [] } = source;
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
  for (const byte of [...MAGIC, ligatures.length ? 2 : 1]) out.u8(byte);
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

  if (ligatures.length) {
    out.varuint(ligatures.length);
    for (const { glyphs: parts, result } of ligatures) {
      checkLigature(parts, result, glyphs.length);
      out.varuint(parts.length);
      for (const id of [...parts, result]) out.varuint(id);
    }
  }
  return out.finish();
}

function checkLigature(parts: readonly number[], result: number, size: number): void {
  // Le glyphe 0 remplace les caractères absents : il ne doit jamais se fondre dans un autre.
  if (parts.length < 2 || parts.includes(0)) throw new RangeError("ligature invalide");
  for (const id of [...parts, result]) checked(id, size);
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
  /** Par premier glyphe, les plus longues d'abord. */
  readonly #ligatures = new Map<number, Ligature[]>();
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
    if (version < 1 || version > FONT_FORMAT_VERSION) throw new RangeError(`version ${version} des polices Sinus non prise en charge`);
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
    for (let left = version >= 2 ? input.varuint() : 0; left > 0; left--) {
      const count = input.varuint();
      if (count > input.remaining) throw new RangeError("données Sinus tronquées");
      const glyphs = Array.from({ length: count }, () => input.varuint());
      const result = input.varuint();
      checkLigature(glyphs, result, this.size);
      const group = this.#ligatures.get(glyphs[0]!) ?? [];
      group.push({ glyphs, result });
      this.#ligatures.set(glyphs[0]!, group);
    }
    for (const group of this.#ligatures.values()) group.sort((a, b) => b.glyphs.length - a.glyphs.length);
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

  /** La plus longue ligature qui commence à `at`, ou null. */
  ligature(glyphs: readonly number[], at = 0): Ligature | null {
    return this.#ligatures.get(glyphs[at]!)?.find((l) => l.glyphs.every((id, i) => glyphs[at + i] === id)) ?? null;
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
