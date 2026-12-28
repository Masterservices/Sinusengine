/* Images de référence des tests, sans navigateur : tracé, PNG en gris et comparaison. */
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { crc32, deflateSync, inflateSync } from "node:zlib";
import type { Polyline } from "../packages/shape/src/index.ts";

export interface Image {
  readonly width: number;
  readonly height: number;
  /** 0 = noir, 255 = blanc. */
  readonly pixels: Uint8Array;
}

export const blank = (width: number, height: number): Image => ({ width, height, pixels: new Uint8Array(width * height).fill(255) });

const ROWS = 8;
/** Écart admis par pixel, sur 255 : absorbe un arrondi différent d'une machine à l'autre. */
const MAX_GAP = 3;

/** Remplit des contours fermés comme le fait un canvas (règle « nonzero »). Le bord est calculé exactement en x. */
export function fill(image: Image, lines: readonly Polyline[], gray = 0): void {
  const { width, height, pixels } = image;
  const crossings = new Map<number, [number, number][]>();
  // Le décalage évite de tomber pile sur un bord horizontal, où un arrondi suffirait à tout changer.
  const level = (row: number) => (row + 0.4871) / ROWS;
  for (const line of lines) {
    line.forEach((a, i) => {
      const b = line[(i + 1) % line.length]!;
      if (a[1] === b[1]) return;
      const [top, bottom, turn] = a[1] < b[1] ? [a, b, 1] : [b, a, -1];
      const last = Math.min(height * ROWS - 1, Math.floor(bottom[1] * ROWS + 1));
      for (let row = Math.max(0, Math.floor(top[1] * ROWS - 1)); row <= last; row++) {
        const y = level(row);
        if (y < top[1] || y >= bottom[1]) continue;
        const x = top[0] + ((bottom[0] - top[0]) * (y - top[1])) / (bottom[1] - top[1]);
        if (!crossings.has(row)) crossings.set(row, []);
        crossings.get(row)!.push([Math.min(width, Math.max(0, x)), turn]);
      }
    });
  }
  const cover = new Float64Array(width * height);
  for (const [row, list] of crossings) {
    list.sort((a, b) => a[0] - b[0]);
    const base = Math.floor(row / ROWS) * width;
    let winding = 0;
    list.forEach(([x, turn], i) => {
      winding += turn;
      const end = list[i + 1]?.[0];
      if (winding === 0 || end === undefined) return;
      for (let k = Math.floor(x); k < end; k++) cover[base + k]! += (Math.min(end, k + 1) - Math.max(x, k)) / ROWS;
    });
  }
  cover.forEach((c, i) => { pixels[i] = Math.round(pixels[i]! + (gray - pixels[i]!) * Math.min(1, c)); });
}

const SIGNATURE = Buffer.from("89504e470d0a1a0a", "hex");

export function encodePng({ width, height, pixels }: Image): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
    size.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([size, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // 8 bits, niveaux de gris
  const rows = Buffer.alloc((width + 1) * height);
  for (let y = 0; y < height; y++) rows.set(pixels.subarray(y * width, (y + 1) * width), y * (width + 1) + 1);
  return Buffer.concat([SIGNATURE, chunk("IHDR", header), chunk("IDAT", deflateSync(rows, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

/** Lit seulement les PNG écrits par encodePng. */
export function decodePng(data: Buffer): Image {
  const [width, height, size] = [data.readUInt32BE(16), data.readUInt32BE(20), data.readUInt32BE(33)];
  const rows = inflateSync(data.subarray(41, 41 + size));
  assert.ok(data.toString("latin1", 37, 41) === "IDAT" && data[24] === 8 && data[25] === 0 && rows.length === (width + 1) * height, "PNG d'un autre outil : relancer npm run images");
  const image = blank(width, height);
  for (let y = 0; y < height; y++) {
    assert.equal(rows[y * (width + 1)], 0, "PNG d'un autre outil : relancer npm run images");
    image.pixels.set(rows.subarray(y * (width + 1) + 1, (y + 1) * (width + 1)), y * width);
  }
  return image;
}

/** Nombre de pixels visiblement différents. */
export function changedPixels(a: Image, b: Image): number {
  assert.deepEqual([a.width, a.height], [b.width, b.height], "les images n'ont pas la même taille");
  return a.pixels.reduce((n, v, i) => n + (Math.abs(v - b.pixels[i]!) > MAX_GAP ? 1 : 0), 0);
}

/** Compare à l'image `name` du dossier. `npm run images` réécrit les références : à regarder avant de les enregistrer. */
export function matchImage(folder: URL, name: string, image: Image): void {
  const file = new URL(`${name}.png`, folder);
  if (process.env["UPDATE_IMAGES"]) {
    mkdirSync(folder, { recursive: true });
    writeFileSync(file, encodePng(image));
    return;
  }
  const expected = decodePng(readFileSync(file));
  let count = Infinity;
  try {
    count = changedPixels(expected, image);
  } finally {
    if (count > 0) {
      const out = new URL("../test-results/", import.meta.url);
      mkdirSync(out, { recursive: true });
      writeFileSync(new URL(`${name}.png`, out), encodePng(image));
    }
  }
  assert.equal(count, 0, `${name} : ${count} pixels ont changé. Résultat dans test-results/${name}.png`);
}
