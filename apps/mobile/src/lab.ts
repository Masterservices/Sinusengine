/* Essais d'optimisation du composant natif, à côté de la référence (nativeDrawing.ts), qui ne change pas. */
import type { ComponentType } from "react";
import { requireNativeView, requireOptionalNativeModule } from "expo";
import type { ViewProps } from "react-native";
import type { Fonts } from "./checks";
import type { AnyScene } from "./methods";
import { compare, nativeScene } from "./nativeScene";
import type { Kind, Session } from "./results";

/** Voir modules/sinus-lab : Android seulement, null ailleurs. */
export const lab = requireOptionalNativeModule<{
  load(fields: Float64Array, parts: Float64Array, ends: Int32Array, layers: Int32Array, colors: Int32Array): number;
  release(id: number): void;
  coordinates(id: number, params: Float64Array, out: Float64Array): void;
  /** `kind` : la vue attendue. `keep` : retenir l'image, sinon la comparer à l'image retenue. Différents, total, dessinés. */
  pixels(label: string, kind: string, keep: boolean): Promise<number[]>;
  startTimes(): void;
  /** Par image, en ms : déformation, tracés, dessin, durée totale, retard entre demande et dessin de la fenêtre. */
  takeTimes(keep: boolean): number[][];
  /** Images reçues par les variantes, remplacées avant calcul, remplacées après calcul, annulées. */
  takeCounts(): number[];
  clock(): number;
  /** Suit les dessins de la fenêtre jusqu'à l'écran : voir Presented.kt. */
  followScreen(on: boolean): Promise<void>;
  /** Par dessin : nouvelle image ou non, scène, instants du dessin, d'envoi, de prise par l'affichage (0 : inconnu). */
  takeScreen(all: boolean): number[][];
  readonly simulated: boolean;
  churn(label: string, rounds: number): Promise<number>;
  /** Générations créées, vivantes, et partages interdits d'un même dessin. */
  lifecycle(): number[];
  parallel(id: number, params: number[], series: number, repeats: number): Promise<string[]>;
  /** Arrête les mesures hors du fil JavaScript, et attend leur vraie fin. */
  stopWork(): Promise<void>;
  workLeft(): number;
  /** Journaux : voir Journal.kt. Ajout seulement, aucun fichier existant n'est récrit. */
  openJournal(): Session[];
  write(kind: Kind, text: string): void;
  /** Nom, contenu et description des journaux des versions précédentes. */
  oldJournals(): string[][];
  opening(): string[];
  /** Copie tous les résultats dans Téléchargements : voir Backup.kt. */
  export(): Promise<string>;
  countAllocations(on: boolean): number[];
  clean(): void;
  /** Témoin de panne : voir Witness.kt. */
  watch(name: string): void;
  beat(): void;
  unwatch(why: string): void;
  note(text: string): void;
  witness(): string;
  oldWitness(): string;
  exits(): string[];
}>("SinusLab");

export const LabView: ComponentType<ViewProps & { source: number; params: readonly number[]; level: number; late: boolean; onFailure: (e: { nativeEvent: { message: string } }) => void }> | null =
  lab && requireNativeView("SinusLab");

/** `late` : peindre au moment du dessin de la fenêtre, comme la référence. Le reste est identique. */
const KINDS = {
  "Référence": { level: 0, late: true },
  "1. Lettres": { level: 1, late: false },
  "1 bis. Lettres, peinte comme la référence": { level: 1, late: true },
  "2. Tracé partagé": { level: 2, late: false },
  "2 bis. Tracé partagé, peint comme la référence": { level: 2, late: true },
  "3. Hors écran": { level: 3, late: false },
} as const;
export type Version = keyof typeof KINDS;
export const kindOf = (v: Version) => KINDS[v];
/** L'optimisation 3 n'est proposée que sur un téléphone simulé, tant qu'elle n'est pas autorisée ailleurs. */
export const VERSIONS = (Object.keys(KINDS) as Version[]).filter((v) => KINDS[v].level < 3 || lab?.simulated);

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
