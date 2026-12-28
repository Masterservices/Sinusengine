import type { Polyline } from "./geometry.ts";
import { boundsOf } from "./geometry.ts";
import { flatten } from "./shape.ts";
import type { WaveShape } from "./shape.ts";

/**
 * Arrondi à `decimals` chiffres, identique à Number(v.toFixed(decimals)) mais sans passer par du texte.
 * Loin d'une égalité, les deux choisissent le même entier, et la division par une puissance de dix est
 * correctement arrondie. Près d'une égalité, ou pour un très grand nombre, toFixed décide.
 */
function rounding(decimals: number): (v: number) => number {
  const scale = 10 ** decimals;
  return (v) => {
    const scaled = v * scale;
    const low = Math.floor(scaled);
    const rest = scaled - low;
    if (Math.abs(scaled) < 1e9 && Math.abs(rest - 0.5) > 1e-6) return (rest < 0.5 ? low : low + 1) / scale + 0;
    return Number(v.toFixed(decimals)) + 0;
  };
}

/** Attribut `d` d'un <path>, avec `decimals` chiffres après la virgule. */
export function polylinesToPathData(lines: readonly Polyline[], closed: (index: number) => boolean = () => true, decimals = 2): string {
  const round = rounding(decimals);
  let data = "";
  lines.forEach((line, i) => {
    if (line.length === 0) return;
    let mark = "M";
    for (const p of line) {
      data += mark + round(p[0]) + " " + round(p[1]);
      mark = "L";
    }
    if (closed(i)) data += "Z";
  });
  return data;
}

/** Même texte que polylinesToPathData, depuis des coordonnées à plat x, y, x, y… `ends` : nombre de points à la fin de chaque contour, tous fermés. */
export function pointsToPathData(points: ArrayLike<number>, ends: ArrayLike<number>, decimals = 2): string {
  const round = rounding(decimals);
  let data = "";
  let at = 0;
  for (let i = 0; i < ends.length; i++) {
    const end = ends[i]! * 2;
    if (at === end) continue;
    let mark = "M";
    for (; at < end; at += 2) {
      data += mark + round(points[at]!) + " " + round(points[at + 1]!);
      mark = "L";
    }
    data += "Z";
  }
  return data;
}

export interface SvgOptions {
  readonly tolerance: number;
  readonly fill?: string;
  readonly decimals?: number;
}

/** Document SVG cadré sur la forme. Les contours ouverts sont remplis comme s'ils étaient fermés. */
export function shapeToSvg(shape: WaveShape, options: SvgOptions): string {
  const { tolerance, fill = "#000", decimals = 2 } = options;
  const lines = flatten(shape, { tolerance });
  const box = boundsOf(lines) ?? { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  const data = polylinesToPathData(lines, (i) => shape.contours[i]!.closed, decimals);
  const color = fill.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const view = [box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY].join(" ");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}"><path fill="${color}" d="${data}"/></svg>`;
}
