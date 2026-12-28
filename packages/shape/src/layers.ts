import { deformShape } from "./deform.ts";
import type { Deformation } from "./deform.ts";
import { applyMatrix, boundsOf, stretchOf } from "./geometry.ts";
import type { Box, Matrix, Polyline } from "./geometry.ts";
import type { FlattenOptions, WaveShape } from "./shape.ts";
import { polylinesToPathData } from "./svg.ts";

/** Une forme et son aspect. Les calques se dessinent dans l'ordre : le premier est au fond. */
export interface Layer {
  readonly shape: WaveShape;
  /** Appliquée d'abord, dans le repère de la forme. */
  readonly deformation?: Deformation;
  /** Appliquée ensuite. */
  readonly transform?: Matrix;
  readonly fill?: string;
  readonly stroke?: { readonly color: string; readonly width: number };
  /** De 0 à 1. */
  readonly opacity?: number;
}

/** Contours d'un calque, prêts à dessiner. `tolerance` vaut pour le résultat, agrandissement compris. */
export function layerLines(layer: Layer, { tolerance }: FlattenOptions): Polyline[] {
  const { shape, transform, deformation = { x: [], y: [] } } = layer;
  const scale = transform ? stretchOf(transform) : 1;
  const lines = deformShape(shape, deformation, { tolerance: scale > 0 ? tolerance / scale : tolerance });
  return transform ? lines.map((line) => line.map((p) => applyMatrix(transform, p))) : lines;
}

export interface LayersSvgOptions extends FlattenOptions {
  /** Cadre ; par défaut, celui des contours, sans l'épaisseur des traits. */
  readonly box?: Box;
}

export function layersToSvg(layers: readonly Layer[], options: LayersSvgOptions): string {
  const drawn = layers.map((layer) => ({ layer, lines: layerLines(layer, options) }));
  const box = options.box ?? boundsOf(drawn.flatMap((d) => d.lines)) ?? { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const paths = drawn.map(({ layer: { shape, fill, stroke, opacity }, lines }) => {
    const pen = stroke ? ` stroke="${escape(stroke.color)}" stroke-width="${stroke.width}" stroke-linejoin="round" stroke-linecap="round"` : "";
    const veil = opacity === undefined ? "" : ` opacity="${opacity}"`;
    return `<path fill="${escape(fill ?? "none")}"${pen}${veil} d="${polylinesToPathData(lines, (i) => shape.contours[i]!.closed)}"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY].join(" ")}">${paths.join("")}</svg>`;
}
