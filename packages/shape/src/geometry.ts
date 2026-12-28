export type Point = readonly [x: number, y: number];
export type Line = readonly [x: number, y: number];
export type Cubic = readonly [x1: number, y1: number, x2: number, y2: number, x: number, y: number];
export type Segment = Line | Cubic;

/** Un contour exact, fait de droites et de courbes de Bézier : la géométrie de départ. */
export interface PathContour {
  readonly start: Point;
  readonly segments: readonly Segment[];
  readonly closed: boolean;
}

/** [a, b, c, d, e, f] : x' = a·x + c·y + e ; y' = b·x + d·y + f. */
export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

export interface Box {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export type Polyline = readonly Point[];

/** Courbe de Bézier du second degré, élevée au troisième sans perte. */
export function quadratic(from: Point, control: Point, to: Point): Cubic {
  return [
    from[0] + (2 / 3) * (control[0] - from[0]),
    from[1] + (2 / 3) * (control[1] - from[1]),
    to[0] + (2 / 3) * (control[0] - to[0]),
    to[1] + (2 / 3) * (control[1] - to[1]),
    to[0],
    to[1],
  ];
}

export const endOf = (s: Segment): Point => [s[s.length - 2]!, s[s.length - 1]!];

export function cubicAt(from: Point, s: Cubic, t: number): Point {
  const u = 1 - t;
  const [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [a * from[0] + b * s[0] + c * s[2] + d * s[4], a * from[1] + b * s[1] + c * s[3] + d * s[5]];
}

export function boundsOf(lines: readonly Polyline[]): Box | null {
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const line of lines) {
    for (const [x, y] of line) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  return minX <= maxX ? { minX, minY, maxX, maxY } : null;
}
