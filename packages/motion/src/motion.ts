import { TAU } from "@sinus/core";
import { multiply } from "@sinus/shape";
import type { Deformation, Layer, Matrix, PlaneWave, Point } from "@sinus/shape";
import { clockAt, trackAt } from "./time.ts";
import type { Clock, Track } from "./time.ts";

/** Une onde qui avance : `rate` cycles par unité de temps. */
export interface TravellingWave extends PlaneWave {
  readonly rate: number;
}

/** Un mouvement est une donnée, pas une fonction : il se copie, s'enregistre en JSON et se rejoue à l'identique. */
export interface Motion {
  readonly x?: number | Track;
  readonly y?: number | Track;
  /** En radians. Avec y vers le bas, un angle positif tourne dans le sens des aiguilles d'une montre. */
  readonly rotation?: number | Track;
  /** 1 par défaut. */
  readonly scaleX?: number | Track;
  readonly scaleY?: number | Track;
  /** Point fixe de la rotation et de l'échelle, dans le repère de la forme. */
  readonly pivot?: Point;
  readonly deformation?: {
    readonly x: readonly TravellingWave[];
    readonly y: readonly TravellingWave[];
    /** Multiplie les amplitudes. 1 par défaut. */
    readonly strength?: number | Track;
  };
  readonly clock?: Clock;
}

export interface Pose {
  readonly transform: Matrix;
  readonly deformation: Deformation;
}

/** Position, rotation, échelle et déformation à l'instant t. Ne dépend que des arguments. */
export function poseAt(motion: Motion, t: number): Pose {
  if (!Number.isFinite(t)) throw new RangeError("t doit être un nombre fini");
  const time = motion.clock ? clockAt(motion.clock, t) : t;
  const value = (track: number | Track | undefined, rest: number) => (track === undefined ? rest : trackAt(track, time));
  const angle = value(motion.rotation, 0);
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [sx, sy] = [value(motion.scaleX, 1), value(motion.scaleY, 1)];
  const [px, py] = motion.pivot ?? [0, 0];
  const [a, b, c, d] = [cos * sx, sin * sx, -sin * sy, cos * sy];
  const { deformation: wave } = motion;
  const strength = value(wave?.strength, 1);
  const move = (waves: readonly TravellingWave[] = []) =>
    waves.map(({ frequency, amplitude, phase, rate }): PlaneWave => ({
      frequency,
      amplitude: amplitude * strength,
      phase: phase + TAU * ((rate * time) % 1), // sans les tours entiers, la précision ne baisse pas avec le temps
    }));
  return {
    transform: [a, b, c, d, value(motion.x, 0) + px - a * px - c * py, value(motion.y, 0) + py - b * px - d * py],
    deformation: { x: move(wave?.x), y: move(wave?.y) },
  };
}

/**
 * Plusieurs mouvements à la fois, appliqués dans l'ordre : le premier est le plus proche de la forme.
 * Les déformations s'ajoutent et agissent toutes dans le repère de la forme, avant les transformations.
 */
export function combinedPose(motions: readonly Motion[], t: number): Pose {
  return motions.map((m) => poseAt(m, t)).reduce(
    (inner, outer): Pose => ({
      transform: multiply(outer.transform, inner.transform),
      deformation: { x: [...inner.deformation.x, ...outer.deformation.x], y: [...inner.deformation.y, ...outer.deformation.y] },
    }),
    { transform: [1, 0, 0, 1, 0, 0], deformation: { x: [], y: [] } },
  );
}

/** Le calque à l'instant t. Sa propre transformation et sa propre déformation servent de point de départ. */
export function animateLayer(layer: Layer, motions: readonly Motion[], t: number): Layer {
  const { transform, deformation } = combinedPose(motions, t);
  return {
    ...layer,
    transform: layer.transform ? multiply(transform, layer.transform) : transform,
    deformation: { x: [...(layer.deformation?.x ?? []), ...deformation.x], y: [...(layer.deformation?.y ?? []), ...deformation.y] },
  };
}
