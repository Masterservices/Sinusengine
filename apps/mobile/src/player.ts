import type { Frame } from "./methods";

/** Une image prête, et l'instant de l'animation qu'elle représente. */
export interface Ready {
  readonly t: number;
  readonly frames: Frame[];
}

export interface Player {
  /** À appeler quand React a pris l'image en compte. */
  painted(): void;
  stop(): void;
}

/**
 * Fait défiler une animation. `make` calcule l'image d'un instant, `show` la donne à React.
 *
 * Méthode actuelle : à chaque rafraîchissement, calculer puis montrer.
 * Calcul en avance (`ahead`) : montrer l'image déjà prête, puis calculer la suivante pendant qu'Android travaille.
 * Si elle n'est pas prête au rafraîchissement, la montrer dès qu'elle l'est : attendre le suivant gâcherait du temps.
 * L'image est la même fonction du temps dans les deux cas ; seul change le moment où elle est calculée.
 */
export function play({ from = 0, ahead, make, show }: { from?: number; ahead: boolean; make: (t: number) => Frame[]; show: (ready: Ready, now: number) => void }): Player {
  const start = performance.now();
  const clock = (now: number) => from + (now - start) / 1000;
  let ready: Ready | null = null;
  let [last, interval, latest] = [start, 1 / 60, from];
  let stopped = false;
  let late = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const prepare = () => {
    // L'image paraîtra au prochain passage : on vise cet instant, sans jamais revenir en arrière.
    latest = Math.max(latest, clock(last) + interval);
    ready = { t: latest, frames: make(latest) };
    if (late) deliver();
  };
  const deliver = () => {
    late = !ready;
    if (!ready) return;
    const now = performance.now();
    // Un arrêt de plus d'un quart de seconde n'est pas un rythme.
    interval = Math.min(0.25, (now - last) / 1000);
    last = now;
    const current = ready;
    ready = null;
    show(current, now);
  };
  if (ahead) prepare();
  let id = requestAnimationFrame(function next() {
    if (ahead) deliver();
    else {
      const now = performance.now();
      show({ t: clock(now), frames: make(clock(now)) }, now);
    }
    if (!stopped) id = requestAnimationFrame(next);
  });
  return {
    painted() {
      // Dans une tâche à part : React Native envoie l'image à Android à la fin de la tâche en cours.
      if (ahead && !ready && !stopped) timer = setTimeout(prepare, 0);
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(id);
      clearTimeout(timer);
    },
  };
}
