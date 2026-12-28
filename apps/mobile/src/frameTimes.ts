import { requireOptionalNativeModule } from "expo";

/** Voir modules/frame-times : Android seulement, null ailleurs. */
export const frameTimes = requireOptionalNativeModule<{
  start(): void;
  /** Une ligne par image affichée : animation, mise en place, dessin, synchronisation, ordres, échange, total, attente avant l'image, gestes, en ms. */
  stop(): number[][];
  /** Mémoire Java : octets créés, nombre de nettoyages, leur durée en ms. */
  memory(): number[];
  keepAwake(on: boolean): void;
}>("FrameTimes");
