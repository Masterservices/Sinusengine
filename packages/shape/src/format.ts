import { ByteReader, ByteWriter } from "@sinus/core";
import { readOutline } from "./decode.ts";
import { encodeOutline } from "./encode.ts";
import type { PathContour } from "./geometry.ts";
import type { WaveShape } from "./shape.ts";

/* En-tête : "SNH", version, unité (float64), puis le groupe de tracés de encodeOutline. */
const MAGIC = [0x53, 0x4e, 0x48] as const;
export const SHAPE_FORMAT_VERSION = 1;

export interface EncodeShapeOptions {
  /** Écart visé sur chaque axe, dans l'unité des coordonnées. Par défaut : un millième de la plus grande coordonnée. */
  readonly tolerance?: number;
}

export function encodeShape(path: readonly PathContour[], options: EncodeShapeOptions = {}): Uint8Array {
  let unit = 0;
  for (const c of path) for (const v of [...c.start, ...c.segments.flat()]) unit = Math.max(unit, Math.abs(v));
  unit ||= 1;
  const outline = encodeOutline(path, { unit, tolerance: options.tolerance ?? unit / 1000 });
  const out = new ByteWriter();
  for (const byte of [...MAGIC, SHAPE_FORMAT_VERSION]) out.u8(byte);
  out.float(unit, 64);
  out.bytes(outline);
  return out.finish();
}

/** Lit une forme. Des données abîmées lèvent une RangeError. */
export function decodeShape(data: Uint8Array): WaveShape {
  const input = new ByteReader(data);
  for (const byte of MAGIC) if (input.u8() !== byte) throw new RangeError("ce n'est pas une forme Sinus");
  const version = input.u8();
  if (version !== SHAPE_FORMAT_VERSION) throw new RangeError(`version ${version} des formes Sinus non prise en charge`);
  return readOutline(input, input.float(64));
}

/** Convertit une géométrie exacte en ondes. */
export function shapeFromPath(path: readonly PathContour[], options?: EncodeShapeOptions): WaveShape {
  return decodeShape(encodeShape(path, options));
}

/** Lit le résultat de encodeOutline. */
export function decodeOutline(data: Uint8Array, unit: number): WaveShape {
  return readOutline(new ByteReader(data), unit);
}
