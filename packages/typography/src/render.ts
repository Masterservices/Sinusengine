import { flatten, limitHarmonics, polylinesToPathData, transformShape } from "@sinus/shape";
import type { Point, Polyline } from "@sinus/shape";
import type { SinusFont } from "./font.ts";
import type { TextLayout } from "./layout.ts";
import { checkStyle, undulate } from "./style.ts";
import type { TextStyle } from "./style.ts";

/** Nombre de versions d'une même lettre quand le style ondule : deux « e » voisins ne sont pas identiques. */
export const VARIANTS = 4;

/** Tracés des glyphes dans un style, gardés en mémoire. Unité : le corps, y vers le bas. */
export class GlyphOutlines {
  readonly font: SinusFont;
  readonly style: TextStyle;
  /** Tracés avant ondulation. Partagés entre les phases d'une même animation. */
  #base = new Map<string, Polyline[]>();
  readonly #styled = new Map<string, Polyline[]>();

  constructor(font: SinusFont, style: TextStyle) {
    checkStyle(style);
    this.font = font;
    this.style = style;
  }

  /** Même police et mêmes tracés de départ, autre phase. Pour animer un texte entier, AnimatedText est plus rapide. */
  withPhase(phase: number): GlyphOutlines {
    const { undulation } = this.style;
    if (!undulation) return this;
    const next = new GlyphOutlines(this.font, { ...this.style, undulation: { ...undulation, phase } });
    next.#base = this.#base;
    return next;
  }

  /** `tolerance` : écart maximal des lignes brisées, en part du corps. */
  get(id: number, variant = 0, tolerance = 0.0005): readonly Polyline[] {
    const { undulation } = this.style;
    if (!undulation) return this.#exact(id, tolerance);
    const v = ((variant % VARIANTS) + VARIANTS) % VARIANTS;
    const key = `${id} ${v} ${tolerance}`;
    let lines = this.#styled.get(key);
    if (!lines) {
      const angle = (v / VARIANTS) * 2 * Math.PI;
      lines = this.#exact(id, tolerance).map((line) => line.map((p): Point => undulate(p, undulation, angle)));
      this.#styled.set(key, lines);
    }
    return lines;
  }

  /** Tracés dans le style, avant ondulation. */
  still(id: number, tolerance = 0.0005): readonly Polyline[] {
    return this.#exact(id, tolerance);
  }

  #exact(id: number, tolerance: number): Polyline[] {
    const key = `${id} ${tolerance}`;
    let lines = this.#base.get(key);
    if (!lines) {
      const { slant, harmonics, facets, undulation } = this.style;
      const k = 1 / this.font.metrics.unitsPerEm;
      const shape = transformShape(limitHarmonics(this.font.glyph(id).shape, harmonics), [k, 0, -slant * k, k, 0, 0]);
      lines = flatten(shape, { tolerance: facets || tolerance });
      if (undulation) lines = lines.map((line) => subdivide(line, 0.04));
      this.#base.set(key, lines);
    }
    return lines;
  }
}

/** Ajoute des points sur les longs segments, pour qu'ils puissent onduler. */
function subdivide(line: Polyline, step: number): Polyline {
  return line.flatMap((a, i) => {
    const b = line[(i + 1) % line.length]!;
    const count = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    return Array.from({ length: count }, (_, k): Point => [a[0] + ((b[0] - a[0]) * k) / count, a[1] + ((b[1] - a[1]) * k) / count]);
  });
}

/** Finesse des tracés, en part du corps : texte courant, puis titres. */
const TOLERANCES = [0.0015, 0.0002] as const;
/** Corps, en pixels réels, jusqu'auquel la finesse du texte courant reste invisible (0,15 pixel au plus). */
const TEXT_SIZE = 100;

/** Dessine des textes dans un canvas. Un chemin par glyphe est préparé une fois, puis réutilisé. */
export class CanvasTextRenderer {
  readonly outlines: GlyphOutlines;
  readonly #paths = [new Map<number, Path2D>(), new Map<number, Path2D>()] as const;

  constructor(outlines: GlyphOutlines) {
    this.outlines = outlines;
  }

  #path(id: number, variant: number, level: 0 | 1): Path2D {
    const key = id * VARIANTS + variant;
    let path = this.#paths[level].get(key);
    if (!path) {
      path = new Path2D();
      for (const line of this.outlines.get(id, variant, TOLERANCES[level])) {
        line.forEach((p, i) => (i ? path!.lineTo(p[0], p[1]) : path!.moveTo(p[0], p[1])));
        path.closePath();
      }
      this.#paths[level].set(key, path);
    }
    return path;
  }

  /** Dessine avec le fillStyle courant ; (x, y) est le coin haut gauche. `lines` limite aux lignes [début, fin[. */
  draw(context: CanvasRenderingContext2D, layout: TextLayout, x = 0, y = 0, lines: readonly [number, number] = [0, Infinity]): void {
    const { size } = layout;
    const m = context.getTransform();
    const level = size * Math.hypot(m.a, m.b) <= TEXT_SIZE ? 0 : 1;
    for (const line of layout.lines.slice(...lines)) {
      for (const g of line.glyphs) {
        const [dx, dy] = [x + g.x, y + line.y];
        context.setTransform(m.a * size, m.b * size, m.c * size, m.d * size, m.a * dx + m.c * dy + m.e, m.b * dx + m.d * dy + m.f);
        context.fill(this.#path(g.glyph, this.outlines.style.undulation ? g.start % VARIANTS : 0, level));
      }
    }
    context.setTransform(m);
  }
}

/** Le texte composé, en SVG. Le texte d'origine reste lisible par les lecteurs d'écran. */
export function layoutToSvg(layout: TextLayout, outlines: GlyphOutlines, fill = "#000"): string {
  const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
  const { size } = layout;
  const data = layout.lines
    .flatMap((line) =>
      line.glyphs.map((g) =>
        polylinesToPathData(
          outlines.get(g.glyph, g.start % VARIANTS).map((l) => l.map((p): Point => [p[0] * size + g.x, p[1] * size + line.y])),
        ),
      ),
    )
    .join("");
  const box = `0 0 ${layout.width.toFixed(2)} ${layout.height.toFixed(2)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" role="img"><title>${escape(layout.text)}</title><path fill="${escape(fill)}" d="${data}"/></svg>`;
}
