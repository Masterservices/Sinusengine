import { requireOptionalNativeModule } from "expo";

/** Relevés d'Android, en millisecondes. Une ligne par image, sauf mention contraire. */
export interface Taken {
  /** Attente avant l'image, gestes, préparation, mise en place, dessin, synchronisation, ordres, échange, total, carte graphique (-1 avant Android 12), instant (-1 avant Android 8). */
  readonly frames: number[][];
  /** Application de l'image par React Native : durée, temps réel de processeur, lecture du texte, objets du tracé, attente depuis l'envoi. */
  readonly mounts: number[][];
  /** Dix fois par seconde : cœur, MHz et MHz maximum du fil d'affichage, puis du fil JavaScript. -1 si illisible. */
  readonly samples: number[][];
  /** Dessin de l'image par react-native-svg, sans son envoi. */
  readonly drawings: number[];
}

/** Voir modules/frame-times : Android seulement, null ailleurs. */
export const frameTimes = requireOptionalNativeModule<{
  start(): void;
  stop(): Taken;
  /** Comme `stop`, sans arrêter la mesure. */
  take(): Taken;
  /** Mémoire occupée, en octets : Java, native. */
  heap(): number[];
  /** Mémoire de toute l'application, en Ko : total, part graphique. */
  total(): Promise<number[]>;
  collect(): void;
  /** Batterie en %, température en °C, branchée. */
  battery(): number[];
  /** Dernières fermetures : motif, instant, mémoire en Ko. Vide avant Android 11. */
  exits(): number[][];
  /** Mémoire Java : octets créés, nettoyages, leur durée, nettoyages bloquants, leur durée. */
  memory(): number[];
  /** Fréquence de l'écran, économie d'énergie (1 ou 0), état thermique. */
  device(): number[];
  keepAwake(on: boolean): void;
}>("FrameTimes");
