import type { PathContour, Point } from "./geometry.ts";
import type { WaveShape } from "./shape.ts";

/** Ellipse exacte : une seule onde par axe. */
export function ellipse(center: Point, radiusX: number, radiusY = radiusX): WaveShape {
  return {
    contours: [{
      kind: "series",
      closed: true,
      x: { offset: center[0], waves: [{ frequency: 1, amplitude: radiusX, phase: Math.PI / 2 }] },
      y: { offset: center[1], waves: [{ frequency: 1, amplitude: radiusY, phase: 0 }] },
    }],
  };
}

export function polygon(points: readonly Point[]): PathContour {
  if (points.length < 3) throw new RangeError("il faut au moins trois points");
  return { start: points[0]!, segments: points.slice(1), closed: true };
}
