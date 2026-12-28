/// <reference path="./opentype.d.ts" />
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import opentype from "opentype.js";
import { quadratic } from "../packages/shape/src/index.ts";
import type { PathContour, Point, Segment } from "../packages/shape/src/index.ts";

export const FONTS = [
  { id: "literata", name: "Literata", file: "@fontsource/literata/files/literata-latin-400-normal.woff" },
  { id: "inter", name: "Inter", file: "@fontsource/inter/files/inter-latin-400-normal.woff" },
] as const;

export interface OpenedFont {
  readonly font: any;
  readonly bytes: Buffer;
  /** Contours exacts d'un glyphe, y vers le bas, ligne de base à 0. */
  path(index: number): PathContour[];
}

export function openFont(file: string): OpenedFont {
  const bytes = readFileSync(createRequire(import.meta.url).resolve(file));
  const font = opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  return { font, bytes, path: (index) => toContours(font.glyphs.get(index).path.commands) };
}

function toContours(commands: any[]): PathContour[] {
  const contours: { start: Point; segments: Segment[]; closed: boolean }[] = [];
  let at: Point = [0, 0];
  for (const c of commands) {
    const contour = contours.at(-1);
    if (c.type === "Z") continue;
    const to: Point = [c.x, 0 - c.y];
    if (c.type === "M") contours.push({ start: to, segments: [], closed: true });
    else if (c.type === "L") contour!.segments.push(to);
    else if (c.type === "Q") contour!.segments.push(quadratic(at, [c.x1, 0 - c.y1], to));
    else contour!.segments.push([c.x1, 0 - c.y1, c.x2, 0 - c.y2, ...to]);
    at = to;
  }
  return contours;
}
