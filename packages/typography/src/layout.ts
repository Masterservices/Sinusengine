import type { SinusFont } from "./font.ts";
import { checkStyle } from "./style.ts";
import type { TextStyle } from "./style.ts";

export interface LayoutOptions {
  /** Corps, en pixels. */
  readonly size: number;
  /** Largeur de la colonne ; sans limite par défaut. */
  readonly width?: number;
  readonly style: TextStyle;
  /** "justify" étire les espaces, sauf sur la dernière ligne d'un paragraphe. */
  /**
   * Fondre « fi », « ffl »… en un seul dessin, si la police le prévoit. Le texte ne change pas.
   * Par défaut, seulement quand le style n'écarte pas les lettres : une ligature ne peut pas s'étirer.
   */
  readonly ligatures?: boolean;
  readonly align?: "start" | "center" | "end" | "justify";
}

export interface PlacedGlyph {
  readonly glyph: number;
  readonly x: number;
  readonly advance: number;
  /** Place dans le texte d'origine : text.slice(start, end). Une ligature couvre plusieurs caractères. */
  readonly start: number;
  readonly end: number;
}

export interface Line {
  /** Ligne de base. */
  readonly y: number;
  readonly width: number;
  readonly glyphs: readonly PlacedGlyph[];
  readonly start: number;
  readonly end: number;
}

export interface TextLayout {
  readonly text: string;
  readonly size: number;
  readonly width: number;
  readonly height: number;
  readonly lines: readonly Line[];
}

interface Item {
  readonly glyphs: readonly number[];
  readonly start: number;
  readonly end: number;
  readonly kind: "text" | "space" | "hyphen" | "hidden" | "newline";
  readonly scale: number;
  /** La ligne peut être coupée après cet élément. */
  breakAfter: boolean;
}

const SPACE = 0x20;
const HYPHEN = 0x2d;
/** Espaces absentes de beaucoup de polices : largeur par rapport à l'espace ordinaire. */
const SPACES: Record<string, number> = { "\u00a0": 1, "\u202f": 0.6, "\u2009": 0.6, "\u200a": 0.3, "\u2003": 4, "\u2002": 2, "\t": 4 };
const NO_BREAK_SPACES = new Set(["\u00a0", "\u202f"]);

/** Découpe le texte sans jamais le modifier : chaque élément garde sa place d'origine. */
function itemize(font: SinusFont, text: string, ligatures: boolean): Item[] {
  let items: Item[] = [];
  // Une lettre et ses accents combinants forment un seul élément.
  for (const match of text.matchAll(/\r\n|\P{M}\p{M}*|\p{M}+/gsu)) {
    const cluster = match[0];
    const base = { start: match.index, end: match.index + cluster.length, scale: 1, breakAfter: false };
    const spaceId = font.find(SPACE);
    if (cluster === "\n" || cluster === "\r\n" || cluster === "\u2029") {
      items.push({ ...base, glyphs: [], kind: "newline" });
    } else if (cluster === "\u00ad" || cluster === "\u200b") {
      const hyphen = cluster === "\u00ad" ? font.find(HYPHEN) : null;
      items.push({ ...base, glyphs: hyphen === null ? [] : [hyphen], kind: hyphen === null ? "hidden" : "hyphen", breakAfter: true });
    } else if (cluster === " " || cluster in SPACES) {
      const own = font.find(cluster.codePointAt(0)!);
      const glyph = own ?? spaceId;
      const breakAfter = !NO_BREAK_SPACES.has(cluster);
      items.push({ ...base, glyphs: glyph === null ? [] : [glyph], scale: own === null ? (SPACES[cluster] ?? 1) : 1, kind: "space", breakAfter });
    } else if (/^\p{C}/u.test(cluster) && font.find(cluster.codePointAt(0)!) === null) {
      items.push({ ...base, glyphs: [], kind: "hidden" });
    } else {
      const glyphs = [...cluster.normalize("NFC")].map((c) => font.find(c.codePointAt(0)!) ?? 0);
      items.push({ ...base, glyphs, kind: "text", breakAfter: /^[-‐–—]/.test(cluster) });
    }
  }
  if (ligatures) items = joinLigatures(font, items);
  // En français, une espace ordinaire devant « ; : ! ? » ne doit pas rejeter le signe à la ligne.
  items.forEach((item, i) => {
    if (item.kind !== "space") return;
    const next = text.slice(item.end, item.end + 1);
    const previous = text.slice(0, item.start).slice(-1);
    if (/[;:!?»%]/.test(next) || (previous === "«" && items[i - 1]?.kind === "text")) item.breakAfter = false;
  });
  return items;
}

/** Remplace les lettres qui se suivent par leur ligature. Un accent, un signe invisible ou une coupure l'empêche. */
function joinLigatures(font: SinusFont, items: readonly Item[]): Item[] {
  const joinable = (item: Item) => item.kind === "text" && item.glyphs.length === 1;
  // -1 n'est jamais un glyphe : il arrête la recherche.
  const glyphs = items.map((item) => (joinable(item) ? item.glyphs[0]! : -1));
  const joined: Item[] = [];
  for (let i = 0; i < items.length; ) {
    const found = font.ligature(glyphs, i);
    const parts = items.slice(i, i + (found?.glyphs.length ?? 1));
    const [first, last] = [parts[0]!, parts.at(-1)!];
    const keep = found && !parts.slice(0, -1).some((p) => p.breakAfter);
    if (keep) joined.push({ ...first, glyphs: [found.result], end: last.end, breakAfter: last.breakAfter });
    else joined.push(first);
    i += keep ? parts.length : 1;
  }
  return joined;
}

/** Compose des lignes et des paragraphes. Les positions sont en pixels, l'origine en haut à gauche. */
export function layoutText(font: SinusFont, text: string, options: LayoutOptions): TextLayout {
  const { size, width = Infinity, style, align = "start" } = options;
  if (!(size > 0) || !Number.isFinite(size)) throw new RangeError("size doit être un nombre fini, supérieur à 0");
  if (!(width > 0)) throw new RangeError("width doit être supérieur à 0");
  checkStyle(style);
  const { unitsPerEm, ascender, descender } = font.metrics;
  const scale = size / unitsPerEm;
  const spacing = style.letterSpacing * size;
  const leading = style.lineHeight * size;
  const firstBaseline = (leading + (ascender + descender) * scale) / 2;
  const items = itemize(font, text, options.ligatures ?? style.letterSpacing === 0);
  const lines: Line[] = [];

  /** Place les éléments de [from, to[ ; rend aussi la largeur sans les espaces de fin. */
  const place = (from: number, to: number, last: boolean, stretch = 0) => {
    const glyphs: PlacedGlyph[] = [];
    let x = 0;
    let visible = 0;
    let previous: number | null = null;
    for (let i = from; i < to; i++) {
      const item = items[i]!;
      // Un trait d'union conditionnel ne se voit que là où il coupe la ligne.
      if (item.kind === "newline" || (item.kind === "hyphen" && (last || i < to - 1))) continue;
      item.glyphs.forEach((glyph, k) => {
        if (previous !== null) x += font.kerning(previous, glyph) * scale;
        const mark = k > 0;
        const advance = mark ? 0 : font.advance(glyph) * scale * item.scale;
        glyphs.push({ glyph, x: mark ? glyphs.at(-1)!.x : x, advance, start: item.start, end: item.end });
        if (mark) return;
        x += advance;
        if (item.kind !== "space") visible = x;
        x += spacing + (item.kind === "space" ? stretch : 0);
        previous = glyph;
      });
    }
    return { glyphs, visible };
  };

  const push = (from: number, to: number, last: boolean) => {
    let { glyphs, visible } = place(from, to, last);
    const free = width - visible;
    if (Number.isFinite(free) && free > 0) {
      if (align === "justify" && !last) {
        let end = to;
        while (end > from && items[end - 1]!.kind !== "text" && items[end - 1]!.kind !== "hyphen") end--;
        const gaps = items.slice(from, end).filter((i) => i.kind === "space" && i.glyphs.length).length;
        if (gaps > 0) ({ glyphs, visible } = place(from, to, last, free / gaps));
      } else if (align === "center" || align === "end") {
        const shift = align === "end" ? free : free / 2;
        glyphs = glyphs.map((g) => ({ ...g, x: g.x + shift }));
      }
    }
    const start = items[from]?.start ?? text.length;
    lines.push({ y: firstBaseline + lines.length * leading, width: visible, glyphs, start, end: items[to - 1]?.end ?? start });
  };

  let from = 0;
  while (from < items.length) {
    let end = from;
    while (end < items.length && items[end]!.kind !== "newline") end++;
    const paragraph = Math.min(items.length, end + 1);
    while (true) {
      const to = lineEnd(from, end);
      if (to >= end) break;
      push(from, to, false);
      from = to;
    }
    push(from, paragraph, true);
    from = paragraph;
  }
  // Un texte vide, ou terminé par un retour, se finit par une ligne vide.
  if (items.length === 0 || items.at(-1)!.kind === "newline") push(items.length, items.length, true);

  /** Fin de la ligne qui commence à `from` : la dernière coupure qui tient dans la largeur. */
  function lineEnd(from: number, end: number): number {
    if (width === Infinity) return end;
    let x = 0;
    let previous: number | null = null;
    let cut = 0;
    for (let i = from; i < end; i++) {
      const item = items[i]!;
      const glyph = item.glyphs[0];
      if (glyph !== undefined && item.kind !== "hidden") {
        const right: number = x + (previous === null ? 0 : font.kerning(previous, glyph) * scale) + font.advance(glyph) * scale * item.scale;
        const over = right > width + 1e-6;
        if (item.kind === "hyphen") {
          if (!over) cut = i + 1;
          continue;
        }
        // Une espace peut dépasser : elle ne se voit pas en fin de ligne.
        if (over && i > from && item.kind !== "space") return cut || i;
        x = right + spacing;
        previous = glyph;
      }
      if (item.breakAfter) cut = i + 1;
    }
    return end;
  }

  return { text, size, lines, width: Math.max(0, ...lines.map((l) => l.width)), height: lines.length * leading };
}
