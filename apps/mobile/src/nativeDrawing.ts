import type { ComponentType } from "react";
import { requireNativeView, requireOptionalNativeModule } from "expo";
import type { ViewProps } from "react-native";
import type { Fonts } from "./checks";
import { SCENE_NAMES } from "./methods";
import type { SceneName } from "./methods";
import { compare, nativeScene } from "./nativeScene";
import type { DrawingData } from "./nativeScene";

/** Voir modules/sinus-drawing : Android seulement, null ailleurs. */
const drawingModule = requireOptionalNativeModule<{
  load(fields: Float64Array, parts: Float64Array, ends: Int32Array, layers: Int32Array, colors: Int32Array): number;
  release(id: number): void;
  coordinates(id: number, params: Float64Array, out: Float64Array): void;
  /** Pixels différents, pixels en tout, pixels dessinés. Voir SinusDrawingModule.kt. */
  pixels(label: string, native: boolean): Promise<number[]>;
  startTimes(): void;
  /** En ms, par image : calcul, construction du tracé, dessin. */
  stopTimes(): number[][];
}>("SinusDrawing");

export const NativeView: ComponentType<ViewProps & { source: number; params: readonly number[]; onFailure: (e: { nativeEvent: { message: string } }) => void }> | null =
  drawingModule && requireNativeView("SinusDrawing");
export const pixels = (label: string, native: boolean) => drawingModule!.pixels(label, native);
export const startTimes = () => drawingModule?.startTimes();
export const stopTimes = () => drawingModule?.stopTimes() ?? [];

/** Raison pour laquelle l'ancienne méthode doit servir. Un échec vaut jusqu'à la fermeture de l'application. */
let problem = drawingModule ? "" : "le composant natif n’existe que dans l’application Android";
export const nativeProblem = () => problem;
export function reportFailure(message: string): void {
  problem ||= message || "erreur inconnue";
  // Lu dans le journal par l'essai automatique.
  console.log(`SINUS_SECOURS ${problem}`);
}

/** Pour essayer le retour à l'ancienne méthode : lien sinusdemo://secours. Le composant reçoit alors une image incomplète. */
let broken = false;
export const breakOnPurpose = () => void (broken = true);

export interface Loaded {
  readonly id: number;
  params(t: number): number[];
  /** Préparation en JavaScript puis envoi, une seule fois, en ms. */
  readonly prepared: number;
  readonly sent: number;
  readonly bytes: number;
  release(): void;
}

const send = (d: DrawingData) => drawingModule!.load(d.fields, d.parts, d.ends, d.layers, d.colors);

/** Prépare et envoie la scène. Rend null en cas d'échec, après l'avoir signalé. */
export function loadNative(name: SceneName, fonts: Fonts): Loaded | null {
  if (problem) return null;
  try {
    const a = performance.now();
    const { data, params } = nativeScene(name, fonts);
    const b = performance.now();
    const id = send(data);
    return {
      id,
      params: broken ? (t) => params(t).slice(1) : params,
      prepared: b - a,
      sent: performance.now() - b,
      bytes: Object.values(data).reduce((sum: number, list: { byteLength: number }) => sum + list.byteLength, 0),
      // Une dernière image peut encore être en route vers le fil d'affichage.
      release: () => void setTimeout(() => drawingModule!.release(id), 1000),
    };
  } catch (e) {
    reportFailure(String(e));
    return null;
  }
}

/** Les coordonnées calculées par le composant lui-même, sur cet appareil, contre celles de l'ancienne méthode. */
export function checkNative(fonts: Fonts): string {
  if (problem) return `Composant natif : ${problem}. Ancienne méthode utilisée`;
  try {
    let count = 0;
    for (const name of SCENE_NAMES) {
      let id = 0;
      const result = compare(name, fonts, [0, 0.7, 2.3], (data, params) => {
        id ||= send(data);
        const out = new Float64Array(data.ends[data.ends.length - 1]! * 2);
        drawingModule!.coordinates(id, Float64Array.from(params), out);
        return out;
      });
      drawingModule!.release(id);
      if (result.differences.length) throw new Error(result.differences.join(" ; "));
      count += result.count;
    }
    return `Composant natif : ${count} coordonnées sur ${count} identiques à l’ancienne méthode`;
  } catch (e) {
    reportFailure(String(e));
    return `Composant natif : ${String(e)}. Ancienne méthode utilisée`;
  }
}
