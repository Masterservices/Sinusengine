/*
 * Les trois scènes, sous la forme qu'attend modules/sinus-drawing : des points envoyés une fois, puis quelques nombres par image.
 * Les formules sont celles du moteur. `compare` vérifie que chaque coordonnée est celle de l'ancienne méthode.
 */
import { flatten, strain } from "@masterservices/sinusengine/shape";
import type { Layer, PlaneWave, Point, Polyline } from "@masterservices/sinusengine/shape";
import { GlyphOutlines, layoutText, STYLES, VARIANTS } from "@masterservices/sinusengine/typography";
import type { Fonts } from "./checks";
import { scene } from "./generated/scene";
import { animation, image, INK, textOf, TOLERANCE } from "./methods";
import type { AnyScene } from "./methods";

const TAU = 2 * Math.PI;

/** Voir Drawing.kt. */
export interface DrawingData {
  readonly fields: Float64Array;
  readonly parts: Float64Array;
  readonly ends: Int32Array;
  readonly layers: Int32Array;
  readonly colors: Int32Array;
}
export interface NativeScene {
  readonly data: DrawingData;
  /** Par calque : la transformation, puis cos φ et sin φ de chaque onde. */
  params(t: number): number[];
}

const color = (hex: string) => Number.parseInt(`ff${hex.slice(1)}`, 16) | 0;

function pack(fields: number[], parts: number[], ends: number[], layers: number[], fills: string[]): DrawingData {
  return { fields: Float64Array.from(fields), parts: Float64Array.from(parts), ends: Int32Array.from(ends), layers: Int32Array.from(layers), colors: Int32Array.from(fills, color) };
}

/** Mêmes préparations que AnimatedText. Une lettre répétée n'est envoyée qu'une fois. */
function textScene({ text, size }: { text: string; size: number }, fonts: Fonts): NativeScene {
  const style = STYLES.natural;
  const layout = layoutText(fonts.literata, text, { size, width: 780, style });
  const outlines = new GlyphOutlines(fonts.literata, style);
  const { amplitude, frequency } = style.undulation!;
  const known = new Map<string, { from: number; lengths: number[] }>();
  const [fields, parts, ends]: number[][] = [[], [], []];
  let count = 0;
  for (const line of layout.lines) {
    for (const g of line.glyphs) {
      const variant = g.start % VARIANTS;
      const key = `${g.glyph} ${variant}`;
      let shape = known.get(key);
      if (!shape) {
        const contours = outlines.still(g.glyph, TOLERANCE);
        known.set(key, (shape = { from: fields!.length, lengths: contours.map((c) => c.length) }));
        const angle = (variant / VARIANTS) * 2 * Math.PI;
        const turn = (v: number) => TAU * (frequency * v - Math.round(frequency * v)) + angle;
        for (const [x, y] of contours.flat()) {
          const [a, b] = [turn(y), turn(x) + 1];
          fields!.push(x * size, y * size, size * amplitude * Math.sin(a), size * amplitude * Math.cos(a), size * amplitude * Math.sin(b), size * amplitude * Math.cos(b));
        }
      }
      const before = count;
      for (const length of shape.lengths) ends!.push((count += length));
      parts!.push(shape.from, count - before, g.x, line.y);
    }
  }
  return {
    data: pack(fields!, parts!, ends!, [1, parts!.length / 4, ends!.length], [INK]),
    params: (t) => [1, 0, 0, 1, 0, 0, Math.cos(t * 3), Math.sin(t * 3)],
  };
}

/** Points d'un calque avant déformation, découpés comme le fait deformShape. */
function still({ shape, deformation = { x: [], y: [] } }: Layer, tolerance: number): Polyline[] {
  const stretch = strain(deformation);
  const lines = flatten(shape, { tolerance: tolerance / 2 / (1 + stretch) });
  if (stretch === 0) return lines;
  const curve = (waves: readonly PlaneWave[]) => waves.reduce((sum, w) => sum + (TAU * Math.hypot(...w.frequency)) ** 2 * Math.abs(w.amplitude), 0);
  const step = Math.sqrt((4 * tolerance) / Math.hypot(curve(deformation.x), curve(deformation.y)));
  return lines.map((line, i) =>
    line.flatMap((a, k) => {
      const b = line[k + 1] ?? (shape.contours[i]!.closed ? line[0]! : a);
      const count = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      return Array.from({ length: count }, (_, n): Point => [a[0] + ((b[0] - a[0]) * n) / count, a[1] + ((b[1] - a[1]) * n) / count]);
    }));
}

const wavesOf = ({ deformation }: Layer) => [...(deformation?.x ?? []).map((w) => ({ w, down: false })), ...(deformation?.y ?? []).map((w) => ({ w, down: true }))];

/** Dans cette scène, le temps ne change que les transformations et la phase des ondes. */
function boatScene(): NativeScene {
  const [fields, parts, ends, layers]: number[][] = [[], [], [], []];
  const fills: string[] = [];
  let count = 0;
  for (const layer of scene(0)) {
    const waves = wavesOf(layer);
    const lines = still(layer, 0.5);
    const [from, before] = [fields!.length, count];
    for (const line of lines) {
      for (const [x, y] of line) {
        fields!.push(x, y);
        for (const { w, down } of waves) {
          const cycles = w.frequency[0] * x + w.frequency[1] * y;
          const angle = TAU * (cycles - Math.round(cycles));
          const part = [w.amplitude * Math.sin(angle), w.amplitude * Math.cos(angle)];
          fields!.push(...(down ? [0, 0, ...part] : [...part, 0, 0]));
        }
      }
      ends!.push((count += line.length));
    }
    parts!.push(from, count - before, 0, 0);
    layers!.push(waves.length, 1, lines.length);
    fills.push(layer.fill!);
  }
  return {
    data: pack(fields!, parts!, ends!, layers!, fills),
    params: (t) => scene(t).flatMap((layer) => [...(layer.transform ?? [1, 0, 0, 1, 0, 0]), ...wavesOf(layer).flatMap(({ w }) => [Math.cos(w.phase), Math.sin(w.phase)])]),
  };
}

export const nativeScene = (name: AnyScene, fonts: Fonts): NativeScene => (name === "Bateau" ? boatScene() : textScene(textOf(name), fonts));

/** Le calcul de Drawing.kt, récrit ici pour vérifier les données envoyées sans téléphone. */
export function coordinates({ fields, parts, layers }: DrawingData, params: ArrayLike<number>): Float64Array {
  const out: number[] = [];
  const round = (v: number) => Number(v.toFixed(2)) + 0;
  let [at, part] = [0, 0];
  for (let l = 0; l < layers.length; l += 3) {
    const waves = layers[l]!;
    const [a, b, c, d, e, f] = Array.from({ length: 6 }, (_, i) => params[at + i]!) as [number, number, number, number, number, number];
    at += 6;
    for (let n = 0; n < layers[l + 1]!; n++, part += 4) {
      let i = parts[part]!;
      for (let k = 0; k < parts[part + 1]!; k++, i += 2 + 4 * waves) {
        let [moveX, moveY] = [0, 0];
        for (let w = 0; w < waves; w++) {
          const [cos, sin, j] = [params[at + 2 * w]!, params[at + 2 * w + 1]!, i + 2 + 4 * w];
          moveX += fields[j]! * cos + fields[j + 1]! * sin;
          moveY += fields[j + 2]! * cos + fields[j + 3]! * sin;
        }
        const [x, y] = [fields[i]! + moveX + parts[part + 2]!, fields[i + 1]! + moveY + parts[part + 3]!];
        out.push(round(a * x + c * y + e), round(b * x + d * y + f));
      }
    }
    at += 2 * waves;
  }
  return Float64Array.from(out);
}

export type Compute = (data: DrawingData, params: readonly number[]) => Float64Array;

/**
 * Compare chaque nombre, chaque contour et chaque couleur à ceux de l'ancienne méthode (version 82bd262).
 * `differences` est vide si tout est identique.
 */
export function compare(name: AnyScene, fonts: Fonts, times: readonly number[], compute: Compute = coordinates): { count: number; differences: string[] } {
  const { data, params } = nativeScene(name, fonts);
  const old = animation(name, "avant", fonts);
  const differences: string[] = [];
  let count = 0;
  for (const t of times) {
    const frames = image(old, t);
    const wanted = frames.flatMap(({ d }) => (d.match(/-?\d[\d.e+-]*/g) ?? []).map(Number));
    const got = compute(data, params(t));
    let points = 0;
    const ends = frames.flatMap(({ d }) => d.split("Z").slice(0, -1).map((contour) => (points += contour.split("L").length)));
    if (ends.join() !== data.ends.join()) differences.push(`${name}, ${t} s : contours`);
    if (frames.map((f) => color(f.fill)).join() !== data.colors.join()) differences.push(`${name}, ${t} s : couleurs`);
    const wrong = got.length === wanted.length ? wanted.filter((v, i) => v !== got[i]).length : Infinity;
    if (wrong) differences.push(`${name}, ${t} s : ${wrong} nombres sur ${wanted.length}`);
    count += wanted.length;
  }
  return { count, differences };
}
