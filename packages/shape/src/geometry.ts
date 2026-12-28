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

export const applyMatrix = (m: Matrix, [x, y]: Point): Point => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** Une seule transformation, égale à `inner` puis `outer`. */
export const multiply = (outer: Matrix, inner: Matrix): Matrix => {
  const [[a, b], [c, d], [e, f]] = [[inner[0], inner[1]], [inner[2], inner[3]], [inner[4], inner[5]]] as [Point, Point, Point];
  const [p, q, r, s, u, v] = outer;
  return [p * a + r * b, q * a + s * b, p * c + r * d, q * c + s * d, p * e + r * f + u, q * e + s * f + v];
};

/** Plus grand agrandissement d'une longueur par la transformation. */
export function stretchOf([a, b, c, d]: Matrix): number {
  return (Math.hypot(a + d, b - c) + Math.hypot(a - d, b + c)) / 2;
}
