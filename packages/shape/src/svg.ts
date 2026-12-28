import type { Polyline } from "./geometry.ts";
import { boundsOf } from "./geometry.ts";
import { flatten } from "./shape.ts";
import type { WaveShape } from "./shape.ts";

/** Attribut `d` d'un <path>, avec `decimals` chiffres après la virgule. */
export function polylinesToPathData(lines: readonly Polyline[], closed: (index: number) => boolean = () => true, decimals = 2): string {
  const number = (v: number) => String(Number(v.toFixed(decimals)) + 0);
  return lines
    .map((line, i) => (line.length ? "M" + line.map((p) => `${number(p[0])} ${number(p[1])}`).join("L") + (closed(i) ? "Z" : "") : ""))
    .join("");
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
