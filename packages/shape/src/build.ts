import { endOf } from "./geometry.ts";
import type { Cubic, PathContour, Point } from "./geometry.ts";
import type { WaveArc, WaveShape } from "./shape.ts";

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

/** Ligne brisée ouverte. */
export function polyline(points: readonly Point[]): PathContour {
  if (points.length < 2) throw new RangeError("il faut au moins deux points");
  return { start: points[0]!, segments: points.slice(1), closed: false };
}

/** Arc d'ellipse, angles en radians, par courbes de Bézier : écart d'au plus 0,03 % du rayon. */
export function arc(center: Point, radiusX: number, radiusY: number, from: number, to: number): PathContour {
  if (!(Math.abs(to - from) <= 2 * Math.PI + 1e-9)) throw new RangeError("un arc fait au plus un tour");
  const count = Math.max(1, Math.ceil(Math.abs(to - from) / (Math.PI / 2) - 1e-9));
  const step = (to - from) / count;
  const pull = (4 / 3) * Math.tan(step / 4);
  const at = (angle: number, out = 0): Point => [
    center[0] + radiusX * (Math.cos(angle) - out * Math.sin(angle)),
    center[1] + radiusY * (Math.sin(angle) + out * Math.cos(angle)),
  ];
  const segments = Array.from({ length: count }, (_, i): Cubic => {
    const a = from + i * step;
    return [...at(a, pull), ...at(a + step, -pull), ...at(a + step)];
  });
  return { start: at(from), segments, closed: false };
}

/**
 * Contours exacts vers ondes, sans perte ni format binaire. Avec t = (1 − cos θ) / 2, une droite
 * tient en deux termes en cosinus et une courbe de Bézier en quatre : les angles restent nets.
 */
export function exactShape(path: readonly PathContour[]): WaveShape {
  return {
    contours: path.map(({ start, segments, closed }) => {
      const arcs: WaveArc[] = [];
      let from = start;
      const line = (to: Point) => [0, 1].map((k) => [(from[k]! + to[k]!) / 2, (from[k]! - to[k]!) / 2]);
      for (const s of segments) {
        const [x, y] = s.length === 2 ? line(s) : [0, 1].map((k) => cosines(from[k]!, s[k]!, s[k + 2]!, s[k + 4]!));
        arcs.push({ x: x!, y: y! });
        from = endOf(s);
      }
      if (closed && (from[0] !== start[0] || from[1] !== start[1])) {
        const [x, y] = line(start);
        arcs.push({ x: x!, y: y! });
      }
      return { kind: "arcs", closed, arcs };
    }),
  };
}

/** Bézier du troisième degré en a0 + a1·cos θ + a2·cos 2θ + a3·cos 3θ. */
const cosines = (a: number, b: number, c: number, d: number): number[] => [
  (5 * (a + d) + 3 * (b + c)) / 16,
  (15 * (a - d) + 3 * (b - c)) / 32,
  (3 * (a + d) - 3 * (b + c)) / 16,
  (a - d - 3 * (b - c)) / 32,
];
