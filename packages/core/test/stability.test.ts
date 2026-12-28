import assert from "node:assert/strict";
import { test } from "node:test";
import { bound, sample, sampleRange } from "../src/index.ts";
import { reference } from "./exact.ts";
import { random, randomSignal } from "./helpers.ts";

/** Erreur relative d'un arrondi en 64 bits. */
const EPS = 2 ** -53;

test("l'erreur suit la limite documentée : (2π·|f·t| + constante) · 2⁻⁵³", () => {
  const next = random(60);
  for (const scale of [1, 1e3, 1e6, 1e9]) {
    for (let i = 0; i < 300; i++) {
      const signal = randomSignal(next, 1);
      const w = signal.waves[0]!;
      const t = (next() * 2 - 1) * scale;
      const limit = EPS * bound(signal) * (2 * Math.PI * Math.abs(w.frequency * t) + 40);
      assert.ok(Math.abs(sample(signal, t) - reference(signal, t)) <= limit, `f=${w.frequency} t=${t}`);
    }
  }
});

test("10 000 ondes : la somme reste stable", () => {
  const signal = randomSignal(random(61), 10_000);
  for (const t of [0, 0.123, 7.7, -31.4]) {
    assert.ok(Math.abs(sample(signal, t) - reference(signal, t)) <= 1e-13 * bound(signal));
  }
});

test("un million d'échantillons : l'erreur ne s'accumule pas", () => {
  const signal = randomSignal(random(62), 3);
  const step = 1 / 44100;
  const values = sampleRange(signal, { step, count: 1_000_000 });
  let worst = 0;
  for (let i = 0; i < values.length; i += 997) worst = Math.max(worst, Math.abs(values[i]! - reference(signal, i * step)));
  assert.ok(worst <= 5e-13 * bound(signal), String(worst / bound(signal)));
});

test("mêmes entrées, mêmes bits", () => {
  const signal = randomSignal(random(63), 50);
  const range = { start: 0.3, step: 0.01, count: 1000 };
  assert.deepEqual(sampleRange(signal, range), sampleRange(structuredClone(signal), range));
});
