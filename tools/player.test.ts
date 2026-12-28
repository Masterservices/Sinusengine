/* Le calcul en avance : mêmes images que la méthode actuelle, dans l'ordre, calculées entre deux affichages. */
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { play } from "../apps/mobile/src/player.ts";
import type { Ready as Shown } from "../apps/mobile/src/player.ts";

type Ready = Shown<{ d: string; fill: string }[]>;
let clock = 0;
let callbacks: (() => void)[] = [];
const real = { now: performance.now, timeout: globalThis.setTimeout };
let tasks: (() => void)[] = [];
beforeEach(() => {
  [clock, callbacks, tasks] = [0, [], []];
  performance.now = () => clock;
  Object.assign(globalThis, {
    requestAnimationFrame: (f: () => void) => callbacks.push(f),
    cancelAnimationFrame: (id: number) => void (callbacks[id - 1] = () => {}),
    setTimeout: (f: () => void) => tasks.push(f),
  });
});
afterEach(() => {
  performance.now = real.now;
  globalThis.setTimeout = real.timeout;
});

const make = (t: number) => [{ d: `M${Math.sin(t)}`, fill: "x" }];
/** Joue `count` rafraîchissements de `step` ms. Rend les images montrées et le journal des événements. */
function run(ahead: boolean, count: number, step = 16): { shown: Ready[]; log: string[] } {
  const [shown, log]: [Ready[], string[]] = [[], []];
  const player = play({ ahead, make: (t) => (log.push("calcul"), make(t)), show: (r) => (log.push("image"), shown.push(r)) });
  for (let i = 0; i < count; i++) {
    clock += step;
    callbacks.splice(0).forEach((f) => f());
    player.painted();
    tasks.splice(0).forEach((f) => f());
  }
  player.stop();
  callbacks.splice(0).forEach((f) => f());
  assert.equal(shown.length, count, "rien ne doit s'afficher après l'arrêt");
  return { shown, log };
}

test("chaque image est exactement celle de son instant", () => {
  for (const ahead of [false, true]) for (const { t, frames } of run(ahead, 50).shown) assert.deepEqual(frames, make(t));
});

test("actuelle : calculer puis montrer ; en avance : montrer puis calculer", () => {
  assert.deepEqual(run(false, 3).log, ["calcul", "image", "calcul", "image", "calcul", "image"]);
  assert.deepEqual(run(true, 3).log, ["calcul", "image", "calcul", "image", "calcul", "image", "calcul"]);
});

test("à rythme régulier, l'image en avance porte l'instant de son affichage", () => {
  run(true, 40).shown.slice(1).forEach(({ t }, i) => assert.ok(Math.abs(t * 1000 - (i + 2) * 16) < 1.1, `${i} : ${t}`));
});

test("le temps ne recule jamais, même après un blocage", () => {
  const shown: Ready[] = [];
  const player = play({ ahead: true, make, show: (r) => shown.push(r) });
  for (const step of [16, 16, 900, 16, 16, 3, 40, 16]) {
    clock += step;
    callbacks.splice(0).forEach((f) => f());
    player.painted();
    tasks.splice(0).forEach((f) => f());
  }
  player.stop();
  shown.forEach(({ t }, i) => assert.ok(i === 0 || t >= shown[i - 1]!.t));
});

test("image pas prête à temps : montrée dès qu'elle l'est, une seule fois par rafraîchissement", () => {
  const shown: number[] = [];
  const player = play({ ahead: true, make, show: () => shown.push(clock) });
  const tick = (at: number) => ((clock = at), callbacks.splice(0).forEach((f) => f()));
  const finish = (at: number) => ((clock = at), player.painted(), tasks.splice(0).forEach((f) => f()));
  tick(16);
  tick(32); // rien de prêt
  finish(38);
  assert.deepEqual(shown, [16, 38]);
  finish(44);
  assert.deepEqual(shown, [16, 38], "la suivante attend le rafraîchissement");
  tick(48);
  assert.deepEqual(shown, [16, 38, 48]);
  player.stop();
  finish(60);
  assert.deepEqual(shown, [16, 38, 48], "rien après l'arrêt");
});
