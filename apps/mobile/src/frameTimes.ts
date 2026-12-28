import { requireOptionalNativeModule } from "expo";

/** Voir modules/frame-times : Android seulement, null ailleurs. */
export const frameTimes = requireOptionalNativeModule<{
  start(): void;
  /** Une ligne par image affichée : animation, mise en place, dessin, synchronisation, ordres, échange, total, en ms. */
  stop(): number[][];
  keepAwake(on: boolean): void;
}>("FrameTimes");
