/*
 * Les mêmes images, calculées par l'ancienne méthode et par les optimisations, pour les comparer sur un même appareil.
 * Rien ici ne change le dessin : `differences` vérifie que tous les tracés sont identiques.
 */
import { layerLines, pointsToPathData, polylinesToPathData } from "@masterservices/sinusengine/shape";
import type { Point, Polyline } from "@masterservices/sinusengine/shape";
import { AnimatedText, GlyphOutlines, layoutText, STYLES } from "@masterservices/sinusengine/typography";
import type { Fonts } from "./checks";
import { scene } from "./generated/scene";
import { LONG_TEXTS } from "./longTexts";
import type { LongName } from "./longTexts";

export const SCENES = { Bateau: "", Mot: "Soleil", Phrase: "Le soleil se lève sur la mer, et la mer lui répond doucement." } as const;
export type SceneName = keyof typeof SCENES;
export const SCENE_NAMES = Object.keys(SCENES) as SceneName[];

export const METHODS = {
  avant: "avant (version 82bd262)",
  "1a": "1a, contours gardés",
  "1b": "1a + 1b, sans sinus répétés",
  "1c": "1c, texte direct",
  après: "après (1a + 1b + 1c)",
} as const;
export type Method = keyof typeof METHODS;
/** Le bateau n'a pas de lettres : seule l'optimisation 1c le concerne. */
export const methodsFor = (name: SceneName): Method[] => (name === "Bateau" ? ["avant", "après"] : ["avant", "1a", "1b", "1c", "après"]);

export type Frame = { readonly d: string; readonly fill: string };
/** Une image en deux temps, pour les mesurer séparément : les points, puis le texte des tracés. */
export interface Animation {
  points(t: number): void;
  paths(): Frame[];
}

/** Texte d'un tracé, tel qu'au commit 82bd262. */
function oldPath(lines: readonly Polyline[]): string {
  const number = (v: number) => String(Number(v.toFixed(2)) + 0);
  return lines.map((line) => (line.length ? "M" + line.map((p) => `${number(p[0])} ${number(p[1])}`).join("L") + "Z" : "")).join("");
}

export const INK = "#22252b";
export const SIZE = 60;
export const TOLERANCE = 0.0015;
/** Les trois scènes habituelles, et les textes longs de la page Limites. */
export type AnyScene = SceneName | LongName;
export const textOf = (name: AnyScene): { text: string; size: number } => (name in LONG_TEXTS ? LONG_TEXTS[name as LongName] : { text: SCENES[name as SceneName], size: SIZE });

export function animation(name: AnyScene, method: Method, fonts: Fonts): Animation {
  const toPath = method === "1c" || method === "après" ? (lines: readonly Polyline[]) => polylinesToPathData(lines) : oldPath;
  if (name === "Bateau") {
    let layers: { lines: Polyline[]; fill: string }[] = [];
    return {
      points: (t) => void (layers = scene(t).map((layer) => ({ lines: layerLines(layer, { tolerance: 0.5 }), fill: layer.fill ?? "none" }))),
      paths: () => layers.map(({ lines, fill }) => ({ d: toPath(lines), fill })),
    };
  }
  const style = STYLES.natural;
  const { text: words, size } = textOf(name);
  const layout = layoutText(fonts.literata, words, { size, width: 780, style });
  const outlines = new GlyphOutlines(fonts.literata, style);
  if (method === "après" || method === "1b") {
    const text = new AnimatedText(outlines, layout, TOLERANCE);
    let points: Float64Array = new Float64Array();
    if (method === "après") return { points: (t) => void (points = text.points(t * 3)), paths: () => [{ d: pointsToPathData(points, text.ends), fill: INK }] };
    let lines: Point[][] = [];
    return {
      points: (t) => {
        points = text.points(t * 3);
        let at = 0;
        lines = text.ends.map((end) => {
          const line: Point[] = [];
          for (; at < end; at++) line.push([points[at * 2]!, points[at * 2 + 1]!]);
          return line;
        });
      },
      paths: () => [{ d: oldPath(lines), fill: INK }],
    };
  }
  let lines: Polyline[] = [];
  return {
    points: (t) => {
      // Avant, withPhase partait toujours d'un cache vide : un objet neuf refait le même travail.
      const start = method === "1a" ? outlines : new GlyphOutlines(fonts.literata, style);
      const moved = start.withPhase(t * 3);
      lines = layout.lines.flatMap((line) => line.glyphs.flatMap((g) => moved.get(g.glyph, g.start, TOLERANCE).map((l) => l.map((p) => [p[0] * size + g.x, p[1] * size + line.y] as const))));
    },
    paths: () => [{ d: toPath(lines), fill: INK }],
  };
}

export function image(a: Animation, t: number): Frame[] {
  a.points(t);
  return a.paths();
}

/** Images dont le tracé n'est pas exactement celui d'avant. Vide si tout est identique. */
export function differences(fonts: Fonts, times: readonly number[]): string[] {
  return SCENE_NAMES.flatMap((name) => {
    const [before, ...others] = methodsFor(name).map((method) => ({ method, frames: animation(name, method, fonts) }));
    return times.flatMap((t) => {
      const wanted = JSON.stringify(image(before!.frames, t));
      return others.filter(({ frames }) => JSON.stringify(image(frames, t)) !== wanted).map(({ method }) => `${name}, ${method}, ${t} s`);
    });
  });
}
