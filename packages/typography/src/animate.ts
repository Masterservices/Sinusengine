import { TAU } from "@sinus/core";
import { pointsToPathData } from "@sinus/shape";
import type { TextLayout } from "./layout.ts";
import { GlyphOutlines, VARIANTS } from "./render.ts";

/** Par point : x, y au repos, puis les parts sinus et cosinus de l'onde de chaque axe. */
const FIELDS = 6;

/**
 * Un texte dont l'ondulation avance, préparé une fois puis redessiné à chaque image.
 *
 * Chaque point suit a · sin(θ + φ), où θ dépend du point et φ du temps. Comme
 * sin(θ + φ) = sin θ · cos φ + cos θ · sin φ, on garde sin θ et cos θ : une image ne demande plus
 * que deux fonctions trigonométriques en tout. C'est la même onde que `undulate`, sans approximation ;
 * seul l'arrondi du dernier chiffre d'un nombre peut différer.
 */
export class AnimatedText {
  /** Nombre de points à la fin de chaque contour. */
  readonly ends: readonly number[];
  readonly #parts: { readonly fields: Float64Array; readonly x: number; readonly y: number }[] = [];
  readonly #points: Float64Array;
  readonly #phase: number;

  /** `tolerance` : écart maximal des lignes brisées, en part du corps. */
  constructor(outlines: GlyphOutlines, layout: TextLayout, tolerance = 0.0005) {
    const { size } = layout;
    const { undulation } = outlines.style;
    this.#phase = undulation?.phase ?? 0;
    const prepared = new Map<string, { fields: Float64Array; lengths: number[] }>();
    const ends: number[] = [];
    let count = 0;
    for (const line of layout.lines) {
      for (const g of line.glyphs) {
        const variant = undulation ? g.start % VARIANTS : 0;
        const key = `${g.glyph} ${variant}`;
        let shape = prepared.get(key);
        if (!shape) {
          const contours = outlines.still(g.glyph, tolerance);
          const fields = new Float64Array(FIELDS * contours.reduce((sum, c) => sum + c.length, 0));
          const { amplitude, frequency } = undulation ?? { amplitude: 0, frequency: 0 };
          const angle = (variant / VARIANTS) * 2 * Math.PI;
          // Même réduction que `wave` : les tours entiers sont retirés avant de multiplier par 2π.
          const turn = (v: number) => TAU * (frequency * v - Math.round(frequency * v)) + angle;
          let at = 0;
          for (const [x, y] of contours.flat()) {
            const [a, b] = [turn(y), turn(x) + 1];
            fields.set([x * size, y * size, size * amplitude * Math.sin(a), size * amplitude * Math.cos(a), size * amplitude * Math.sin(b), size * amplitude * Math.cos(b)], at);
            at += FIELDS;
          }
          prepared.set(key, (shape = { fields, lengths: contours.map((c) => c.length) }));
        }
        for (const length of shape.lengths) ends.push((count += length));
        this.#parts.push({ fields: shape.fields, x: g.x, y: line.y });
      }
    }
    this.ends = ends;
    this.#points = new Float64Array(count * 2);
  }

  /** Coordonnées x, y, x, y… à cette phase. Le tableau est réutilisé : il change au prochain appel. */
  points(phase = this.#phase): Float64Array {
    const [cos, sin] = [Math.cos(phase), Math.sin(phase)];
    const out = this.#points;
    let to = 0;
    for (const { fields, x, y } of this.#parts) {
      for (let i = 0; i < fields.length; i += FIELDS) {
        out[to++] = fields[i]! + (fields[i + 2]! * cos + fields[i + 3]! * sin) + x;
        out[to++] = fields[i + 1]! + (fields[i + 4]! * cos + fields[i + 5]! * sin) + y;
      }
    }
    return out;
  }

  /** Attribut `d` d'un <path>, pour tout le texte. */
  pathData(phase = this.#phase, decimals = 2): string {
    return pointsToPathData(this.points(phase), this.ends, decimals);
  }
}
