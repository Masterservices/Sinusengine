/* Essais d'optimisation du composant natif, à côté de la référence (nativeDrawing.ts), qui ne change pas. */
import type { ComponentType } from "react";
import { requireNativeView, requireOptionalNativeModule } from "expo";
import type { ViewProps } from "react-native";
import type { Fonts } from "./checks";
import type { AnyScene } from "./methods";
import { compare, nativeScene } from "./nativeScene";

/** Voir modules/sinus-lab : Android seulement, null ailleurs. */
export const lab = requireOptionalNativeModule<{
  load(fields: Float64Array, parts: Float64Array, ends: Int32Array, layers: Int32Array, colors: Int32Array): number;
  release(id: number): void;
  coordinates(id: number, params: Float64Array, out: Float64Array): void;
  /** `kind` : la vue attendue. `keep` : retenir l'image, sinon la comparer à l'image retenue. Différents, total, dessinés. */
  pixels(label: string, kind: string, keep: boolean): Promise<number[]>;
  startTimes(): void;
  /** Par image, en ms : déformation, tracés, dessin, durée totale, instant d'affichage, retard. */
  takeTimes(keep: boolean): number[][];
  countAllocations(on: boolean): number[];
  clean(): void;
  /** Témoin de panne : voir Witness.kt. */
  watch(name: string): void;
  beat(): void;
  unwatch(why: string): void;
  note(text: string): void;
  witness(): string;
  exits(): string[];
}>("SinusLab");

export const LabView: ComponentType<ViewProps & { source: number; params: readonly number[]; level: number; onFailure: (e: { nativeEvent: { message: string } }) => void }> | null =
  lab && requireNativeView("SinusLab");

export const VERSIONS = ["Référence", "1. Lettres", "2. Tracé partagé", "3. Hors écran"] as const;
export type Version = (typeof VERSIONS)[number];
export const levelOf = (v: Version) => VERSIONS.indexOf(v);

export function loadLab(name: AnyScene, fonts: Fonts): { id: number; params(t: number): number[]; release(): void } {
  if (!lab) throw new Error("les essais n’existent que dans l’application Android");
  const { data: d, params } = nativeScene(name, fonts);
  const id = lab.load(d.fields, d.parts, d.ends, d.layers, d.colors);
  return { id, params, release: () => void setTimeout(() => lab!.release(id), 1000) };
}

/** Coordonnées des variantes contre l'ancienne méthode, sur cet appareil. */
export function checkLab(names: readonly AnyScene[], fonts: Fonts): string {
  if (!lab) return "Variantes : seulement dans l’application Android";
  let count = 0;
  for (const name of names) {
    let id = 0;
    const result = compare(name, fonts, [0.7], (d, params) => {
      id ||= lab!.load(d.fields, d.parts, d.ends, d.layers, d.colors);
      const out = new Float64Array(d.ends[d.ends.length - 1]! * 2);
      lab!.coordinates(id, Float64Array.from(params), out);
      return out;
    });
    lab.release(id);
    lab.beat();
    if (result.differences.length) return `Variantes : échec, ${result.differences.join(" ; ")}`;
    count += result.count;
  }
  return `Variantes : ${count} coordonnées sur ${count} identiques à l’ancienne méthode`;
}
