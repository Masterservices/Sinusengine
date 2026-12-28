import { analyze } from "@masterservices/sinusengine/core";
import { arc, ellipse, exactShape, polygon } from "@masterservices/sinusengine/shape";
import type { Layer, Point, WaveShape } from "@masterservices/sinusengine/shape";

const TAU = 2 * Math.PI;
const star: Point[] = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 38 : 90;
  return [r * Math.sin((TAU * i) / 10), -r * Math.cos((TAU * i) / 10)];
});
const square: Point[] = [[-70, -70], [70, -70], [70, 70], [-70, 70]];

export const SHAPES = {
  Cercle: ellipse([0, 0], 80),
  Ellipse: ellipse([0, 0], 90, 50),
  Carré: exactShape([polygon(square)]),
  Étoile: exactShape([polygon(star)]),
  Coque: exactShape([{ ...arc([0, -30], 90, 80, 0, Math.PI), closed: true }]),
} satisfies Record<string, WaveShape>;
export type ShapeName = keyof typeof SHAPES;
export const SHAPE_NAMES = Object.keys(SHAPES) as ShapeName[];

/** Des lignes régulières : elles montrent mieux que tout où passe la déformation. */
export const GRID: WaveShape = exactShape(
  Array.from({ length: 9 }, (_, i) => -80 + i * 20).flatMap((v) => [
    { start: [-80, v] as const, segments: [[80, v] as const], closed: false },
    { start: [v, -80] as const, segments: [[v, 80] as const], closed: false },
  ]),
);

/** Mesure 256 points du contour et en tire une onde par harmonique, pour x et pour y. */
function asWaves(points: readonly Point[]): WaveShape {
  const samples = Array.from({ length: 256 }, (_, i): Point => {
    const at = (i / 256) * points.length;
    const [a, b, k] = [points[Math.floor(at)]!, points[(Math.floor(at) + 1) % points.length]!, at % 1];
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  });
  return { contours: [{ kind: "series", closed: true, x: analyze(samples.map((p) => p[0])), y: analyze(samples.map((p) => p[1])) }] };
}
export const WAVE_SHAPES = { Étoile: asWaves(star), Carré: asWaves(square) };
export type WaveShapeName = keyof typeof WAVE_SHAPES;

export const outline = (shape: WaveShape, color: string, width = 1): Layer => ({ shape, stroke: { color, width } });
