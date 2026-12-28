import { sample } from "@sinus/core";
import type { SinusSignal } from "@sinus/core";

/** Un nombre qui varie avec le temps : un signal, plus une progression régulière. */
export interface Track extends SinusSignal {
  /** Ajouté par unité de temps : une rotation continue, un défilement. 0 par défaut. */
  readonly slope?: number;
}

export function trackAt(track: number | Track, t: number): number {
  return typeof track === "number" ? track : sample(track, t) + (track.slope ?? 0) * t;
}

/** Passe de `from` à `to` en douceur, sur une demi-onde. À jouer avec une horloge « once ». */
export function transition(from: number, to: number, duration: number): Track {
  if (!(duration > 0) || !Number.isFinite(duration)) throw new RangeError("duration doit être un nombre fini, supérieur à 0");
  return { offset: (from + to) / 2, waves: [{ frequency: 1 / (2 * duration), amplitude: (from - to) / 2, phase: Math.PI / 2 }] };
}

/** Relie le temps commun au temps d'un mouvement. Une même horloge synchronise plusieurs mouvements. */
export interface Clock {
  /** Instant de départ. 0 par défaut. */
  readonly start?: number;
  /** 2 = deux fois plus vite. 1 par défaut ; toujours supérieur à 0. */
  readonly speed?: number;
  /** Durée, en temps du mouvement. Sans elle, le mouvement continue sans fin. */
  readonly duration?: number;
  /** once : s'arrête à la fin ; loop : recommence ; alternate : aller puis retour. */
  readonly mode?: "once" | "loop" | "alternate";
}

/** Temps du mouvement au temps commun `t`. Avant le départ, il vaut 0. */
export function clockAt(clock: Clock, t: number): number {
  const { start = 0, speed = 1, duration = Infinity, mode = "once" } = clock;
  if (!Number.isFinite(start) || !(speed > 0) || !Number.isFinite(speed) || !(duration > 0)) throw new RangeError("horloge invalide");
  const local = Math.max(0, (t - start) * speed);
  if (duration === Infinity) return local;
  if (mode === "once") return Math.min(local, duration);
  if (mode === "loop") return local % duration;
  const place = local % (2 * duration);
  return place <= duration ? place : 2 * duration - place;
}
