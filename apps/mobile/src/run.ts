/* Déroulement des mesures de la page Audit : une seule à la fois, et un arrêt attend la vraie fin du travail. */

export class Stopped extends Error {
  constructor() {
    super("mesure arrêtée");
  }
}

/** Une mesure en cours. Son corps passe par ces fonctions pour attendre : après un arrêt, elles lèvent toutes `Stopped`. */
export class Run {
  #stopped = false;
  #failure = "";
  readonly #onStop = new Set<() => void>();
  readonly #line: (line: string) => void;
  /** Tenue quand le corps est fini, nettoyage compris. */
  ended: Promise<void> = Promise.resolve();

  constructor(line: (line: string) => void) {
    this.#line = line;
  }
  get stopped(): boolean {
    return this.#stopped;
  }
  get failure(): string {
    return this.#failure;
  }

  check(): void {
    if (this.#stopped) throw new Stopped();
  }
  /** Un résultat partiel. Ignoré après l'arrêt : il n'appartient plus à la mesure en cours. */
  line(text: string): void {
    if (!this.#stopped) this.#line(text);
  }
  stop(): void {
    if (this.#stopped) return;
    this.#stopped = true;
    for (const f of [...this.#onStop]) f();
    this.#onStop.clear();
  }
  /** Panne signalée hors du corps, par exemple par le composant affiché. */
  fail(message: string): void {
    if (this.#stopped) return;
    this.#failure = message;
    this.stop();
  }

  /** Attend jusqu'à l'appel de `done`, ou jusqu'à l'arrêt. `begin` rend de quoi tout interrompre. */
  until<T>(begin: (done: (value: T) => void) => () => void): Promise<T> {
    return new Promise((resolve, reject) => {
      this.check();
      let cancel = () => {};
      const stopped = () => {
        cancel();
        reject(new Stopped());
      };
      cancel = begin((value) => {
        this.#onStop.delete(stopped);
        resolve(value);
      });
      this.#onStop.add(stopped);
    });
  }
  pause(time: number): Promise<void> {
    return this.until((done) => {
      const id = setTimeout(() => done(undefined), time);
      return () => clearTimeout(id);
    });
  }
  /** Attend un travail natif jusqu'à sa vraie fin, même après un arrêt. `cancel` lui demande de finir plus tôt. */
  async wait<T>(begin: () => Promise<T>, cancel: () => void = () => {}): Promise<T> {
    this.check();
    this.#onStop.add(cancel);
    try {
      const value = await begin();
      this.check();
      return value;
    } finally {
      this.#onStop.delete(cancel);
    }
  }
}

let last: Run | null = null;

/** Lance une mesure, après la vraie fin de la précédente. `onDone` est appelé une fois, jamais après un arrêt. */
export function launch(body: (run: Run) => Promise<string>, onDone: (text: string) => void, onLine: (line: string) => void): Run {
  const run = new Run(onLine);
  const before = last;
  last = run;
  before?.stop();
  run.ended = (async () => {
    await before?.ended;
    let text = "";
    try {
      run.check();
      text = await body(run);
    } catch (e) {
      if (!run.stopped) text = `échec : ${String(e)}`;
    }
    if (run.failure) text = `échec : ${run.failure}`;
    else if (run.stopped) return;
    // Dans une tâche à part : `ended` est tenue avant que la mesure suivante ne commence.
    setTimeout(() => (run.stopped && !run.failure) || onDone(text), 0);
  })();
  return run;
}

/** Arrête la mesure en cours et attend sa vraie fin. */
export async function settle(): Promise<void> {
  const run = last;
  run?.stop();
  await run?.ended;
}
