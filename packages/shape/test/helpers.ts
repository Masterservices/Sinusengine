import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import type { PathContour, Point, Polyline } from "../src/index.ts";

const read = (name: string) => readFileSync(new URL(`../../../legacy/${name}.js`, import.meta.url), "utf8");

/** Moteur d'origine, exécuté sans modification. */
export function loadLegacy() {
  const drawn: { L: Point[][] }[] = [];
  class Path2D {
    L: Point[][] = [];
    moveTo(x: number, y: number) { this.L.push([[x, y]]); }
    lineTo(x: number, y: number) { this.L.at(-1)!.push([x, y]); }
    closePath() {}
  }
  const context: any = { Path2D, devicePixelRatio: 1 };
  runInNewContext(["noyau", "trait", "onde"].map(read).join("\n"), context);
  const target: any = new Proxy({}, { get: (_, k) => (p: any) => { if (k === "fill") drawn.push(p); }, set: () => true });
  const item = (path: readonly PathContour[], size: number) => ({
    w: size, h: size, syms: [],
    items: [{ fill: [0, 0, 0], subs: path.map((c) => ({ z: c.closed ? 1 : 0, p: [...c.start], s: c.segments.map((s) => [...s]) })) }],
  });
  return {
    encode: (path: readonly PathContour[], size: number, eps: number): Uint8Array =>
      Uint8Array.from(context.Sinus.Trait.moteur.encode(item(path, size), eps)),
    /** Octets du groupe de tracés seul : tout ce qui suit la couleur. */
    outline(path: readonly PathContour[], size: number, eps: number): Uint8Array {
      const varint = (n: number) => (n > 16383 ? 3 : n > 127 ? 2 : 1);
      return this.encode(path, size, eps).slice(2 * varint(size) + 1 + 1 + 1 + 1 + 3);
    },
    draw(bytes: Uint8Array, size: number): Polyline[] {
      drawn.length = 0;
      context.Sinus.Onde.dessine({ getContext: () => target, clientWidth: size, width: size, style: {} }, bytes, { finesse: 4, largeur: size });
      return drawn.at(-1)!.L;
    },
  };
}

function toSegment(p: Point, a: Point, b: Point): number {
  const [x, y] = [b[0] - a[0], b[1] - a[1]];
  const l = x * x + y * y;
  const t = l ? Math.min(1, Math.max(0, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / l)) : 0;
  return Math.hypot(p[0] - a[0] - t * x, p[1] - a[1] - t * y);
}

/** Plus grande distance, dans les deux sens, entre deux ensembles de contours fermés. */
export function distance(a: readonly Polyline[], b: readonly Polyline[]): number {
  const one = (from: readonly Polyline[], to: readonly Polyline[]) =>
    Math.max(0, ...from.flat().map((p) => Math.min(...to.flatMap((l) => l.map((q, i) => toSegment(p, q, l[(i + 1) % l.length]!))))));
  return Math.max(one(a, b), one(b, a));
}

/** Contour exact, finement échantillonné. */
export function sampled(path: readonly PathContour[], steps = 24): Polyline[] {
  return path.map((c) => {
    const line: Point[] = [c.start];
    let from = c.start;
    for (const s of c.segments) {
      const to: Point = [s[s.length - 2]!, s[s.length - 1]!];
      if (s.length === 6) {
        for (let i = 1; i < steps; i++) {
          const [t, u] = [i / steps, 1 - i / steps];
          const at = (k: 0 | 1) => u ** 3 * from[k] + 3 * u * u * t * s[k]! + 3 * u * t * t * s[k + 2]! + t ** 3 * s[k + 4]!;
          line.push([at(0), at(1)]);
        }
      }
      line.push(to);
      from = to;
    }
    return line;
  });
}
