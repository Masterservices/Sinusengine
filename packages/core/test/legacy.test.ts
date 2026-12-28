import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { decodeLegacyWaves, fromRadianSeries, sample, TAU, wave } from "../src/index.ts";
import type { SinusSignal } from "../src/index.ts";
import { random } from "./helpers.ts";

/* On exécute le code d'origine, sans le modifier, et on compare. */
interface Legacy {
  S(t: number, f: number, a: number, p: number): number;
  so(series: number[], t: number): number;
}
const read = (name: string) => readFileSync(new URL(`../../../legacy/${name}.js`, import.meta.url), "utf8");
const context: { Sinus?: Legacy } = {};
runInNewContext(read("noyau"), context);
const legacy = context.Sinus!;

/** Une fonction interne de onde.js, prise dans le texte du fichier. */
function internal<F>(name: string): F {
  const line = read("onde").split("\n").find((l) => l.startsWith(`function ${name}(`));
  assert.ok(line, `${name} introuvable dans onde.js`);
  return runInNewContext(`const { M, S, H, T } = Sinus; let pt = 0; ${line} ${name}`, { Sinus: legacy }) as F;
}
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) <= 1e-11, `${a} au lieu de ${b}`);

test("wave équivaut à S, la fréquence passant de radians à cycles", () => {
  const next = random(20);
  for (let i = 0; i < 2000; i++) {
    const [t, f, a, p] = [next() * 20 - 10, next() * 100 - 50, next(), next() * TAU] as const;
    near(wave(t, f / TAU, a, p), legacy.S(t, f, a, p));
  }
});

test("les ondes de 3 octets se décodent comme dans onde.js", () => {
  const next = random(21);
  const bytes = Uint8Array.from({ length: 90 }, () => Math.floor(next() * 256));
  const series = internal<(b: Uint8Array, n: number) => number[]>("dt")(bytes, 30);
  for (let t = 0; t < TAU; t += 0.05) {
    near(sample(decodeLegacyWaves(bytes), t), legacy.so(series, t));
    near(sample(fromRadianSeries(series), t), legacy.so(series, t));
  }
  assert.throws(() => decodeLegacyWaves(new Uint8Array(4)), RangeError);
});

test("un arc de cosinus de onde.js est un signal ordinaire", () => {
  const arc = [0.2, -0.1, 0.05, 0, 0.3];
  const evaluate = internal<(L: number[], t: number) => number>("sv")(arc, 0.7);
  const signal: SinusSignal = { waves: arc.map((amplitude, k) => ({ frequency: k / TAU, amplitude, phase: Math.PI / 2 })) };
  near(sample(signal, 0.7), evaluate);
});
