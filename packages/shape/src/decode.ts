import { TAU } from "@sinus/core";
import type { ByteReader, SinusSignal, SinusWave } from "@sinus/core";
import type { WaveArc, WaveContour, WaveShape } from "./shape.ts";

/** Plage des coordonnées sur 16 bits, en unités. */
export const COORDINATE_MIN = -1;
export const COORDINATE_MAX = 3;
/** Amplitude d'une onde de 3 octets : 1,6 · (octet / 255)². */
export const SERIES_GAIN = 1.6;

/** Lit un groupe de tracés jusqu'au bout des données. */
export function readOutline(input: ByteReader, unit: number): WaveShape {
  if (!(unit > 0) || !Number.isFinite(unit)) throw new RangeError("unité de forme invalide");
  const contours: WaveContour[] = [];
  for (let left = input.varuint(); left > 0; left--) contours.push(readContour(input, unit));
  if (input.remaining > 0) throw new RangeError("octets en trop après la forme");
  return { contours };
}

export function readContour(input: ByteReader, unit: number): WaveContour {
  const flags = input.u8();
  if (flags > 3 || flags === 1) throw new RangeError("type de contour inconnu");
  return flags & 2 ? readArcs(input, unit, (flags & 1) === 0) : readSeries(input, unit);
}

const readCoordinate = (input: ByteReader): number => ((input.u8() * 256 + input.u8()) / 65535) * 4 + COORDINATE_MIN;

function readArcs(input: ByteReader, unit: number, closed: boolean): WaveContour {
  const count = input.varuint();
  let [x, y] = [readCoordinate(input), readCoordinate(input)];
  const arcs: WaveArc[] = [];
  for (let i = 0; i < count; i++) {
    const [u, v] = [readCoordinate(input), readCoordinate(input)];
    const terms = input.u8();
    const scale = 2 * Math.hypot(u - x, v - y);
    const axis = (from: number, to: number, n: number) => {
      const c = [(from + to) / 2, (from - to) / 2];
      for (let k = 0; k < n; k++) {
        const q = (input.u8() - 128) / 127;
        const value = q * Math.abs(q) * scale;
        c.push(value);
        c[k & 1]! -= value; // garde les deux extrémités en place
      }
      return c.map((value) => value * unit);
    };
    arcs.push({ x: axis(x, u, terms >> 4), y: axis(y, v, terms & 15) });
    [x, y] = [u, v];
  }
  return { kind: "arcs", closed, arcs };
}

function readSeries(input: ByteReader, unit: number): WaveContour {
  const [cx, cy, scale] = [readCoordinate(input), readCoordinate(input), readCoordinate(input) + 1];
  const [nx, ny] = [input.u8(), input.u8()];
  const axis = (center: number, count: number): SinusSignal => {
    const waves: SinusWave[] = [];
    let offset = center * unit;
    for (let i = 0; i < count; i++) {
      const frequency = input.u8();
      const amplitude = SERIES_GAIN * (input.u8() / 255) ** 2 * scale * unit;
      const phase = (input.u8() * TAU) / 256;
      if (frequency === 0) offset += amplitude * Math.sin(phase);
      else waves.push({ frequency, amplitude, phase });
    }
    return { waves, offset };
  };
  return { kind: "series", closed: true, x: axis(cx, nx), y: axis(cy, ny) };
}
