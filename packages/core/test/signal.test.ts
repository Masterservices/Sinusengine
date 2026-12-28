import assert from "node:assert/strict";
import { test } from "node:test";
import { analyze, bound, canonicalize, compose, normalize, rms, sample, sampleRange, transform, wave } from "../src/index.ts";
import type { SinusSignal } from "../src/index.ts";
import { random, randomSignal } from "./helpers.ts";

const near = (actual: number, expected: number, tolerance = 1e-12) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} au lieu de ${expected}`);
const TIMES = [-3.7, -1, 0, 0.1, 0.25, 1, 2.9];
const same = (a: SinusSignal, b: SinusSignal, tolerance = 1e-11) => TIMES.forEach((t) => near(sample(a, t), sample(b, t), tolerance));

test("wave suit a·sin(2πft + p)", () => {
  near(wave(0.25, 1, 2, 0), 2);
  near(wave(0, 5, 3, Math.PI / 6), 1.5);
  near(wave(0.3, 1.7, 0.8, 0.4), 0.8 * Math.sin(2 * Math.PI * 1.7 * 0.3 + 0.4));
});

test("wave reste périodique loin de l'origine", () => {
  near(wave(1e9 + 0.25, 1, 1, 0), 1, 1e-15);
  near(wave(-1e9 + 0.25, 1, 1, 0), 1, 1e-15);
});

test("un signal vide vaut son offset", () => {
  assert.equal(sample({ waves: [] }, 3), 0);
  assert.equal(sample({ waves: [], offset: 2 }, 3), 2);
});

test("sampleRange rend les mêmes valeurs que sample", () => {
  const signal = randomSignal(random(1), 20);
  const values = sampleRange(signal, { start: -2, step: 0.00371, count: 5000 });
  values.forEach((v, i) => near(v, sample(signal, -2 + i * 0.00371), 1e-10));
  assert.equal(sampleRange(signal, { step: 1, count: 0 }).length, 0);
  assert.throws(() => sampleRange(signal, { step: 1, count: 1.5 }), RangeError);
});

test("compose additionne et garde les paramètres d'origine", () => {
  const next = random(2);
  const [a, b] = [randomSignal(next, 4), randomSignal(next, 5)];
  const sum = compose([a, b]);
  TIMES.forEach((t) => near(sample(sum, t), sample(a, t) + sample(b, t)));
  assert.deepEqual(sum.waves, [...a.waves, ...b.waves]);
  assert.deepEqual(compose([]), { waves: [], offset: 0 });
});

test("transform applique gain, vitesse, avance et offset", () => {
  const s = randomSignal(random(3), 6);
  const changed = transform(s, { gain: -2, timeScale: 1.5, timeShift: 0.3, offset: 4 });
  TIMES.forEach((t) => near(sample(changed, t), -2 * sample(s, 1.5 * t + 0.3) + 4, 1e-10));
  const sine = { waves: [{ frequency: 1, amplitude: 1, phase: 0 }] };
  near(sample(transform(sine, { phaseShift: Math.PI / 2 }), 0), 1);
});

test("canonicalize garde la courbe et donne une écriture unique", () => {
  const next = random(4);
  for (let i = 0; i < 100; i++) {
    const s = randomSignal(next, 30, i % 2 === 0);
    const c = canonicalize(s);
    same(s, c);
    c.waves.forEach((w, k) => {
      assert.ok(w.amplitude > 0 && w.phase >= 0 && w.phase < 2 * Math.PI);
      assert.ok(w.frequency > (c.waves[k - 1]?.frequency ?? 0));
    });
  }
  const w = { frequency: 2, amplitude: 1, phase: 0.5 };
  assert.deepEqual(canonicalize({ waves: [w, { ...w, amplitude: -1 }] }).waves, []);
  const constant = canonicalize({ waves: [{ frequency: 0, amplitude: 3, phase: Math.PI / 2 }], offset: 1 });
  assert.deepEqual(constant, { waves: [], offset: 4 });
  assert.throws(() => canonicalize({ waves: [{ ...w, phase: NaN }] }), RangeError);
});

test("normalize borne la courbe ou fixe sa valeur efficace", () => {
  const s = randomSignal(random(5), 12);
  const n = normalize(s);
  near(bound(n), 1);
  sampleRange(n, { step: 0.0013, count: 5000 }).forEach((v) => assert.ok(Math.abs(v) <= 1 + 1e-12));
  near(rms(normalize(s, { by: "rms", target: 3 })), 3);
  near(rms({ waves: [{ frequency: 5, amplitude: 1, phase: 1 }] }), Math.SQRT1_2);
  const zero = { waves: [], offset: 0 };
  assert.equal(normalize(zero), zero);
});

test("analyze repasse par chaque échantillon", () => {
  const next = random(6);
  for (const n of [1, 2, 3, 8, 63, 128]) {
    const samples = Array.from({ length: n }, () => next() * 2 - 1);
    const signal = analyze(samples, { period: 2.5 });
    sampleRange(signal, { step: 2.5 / n, count: n }).forEach((v, i) => near(v, samples[i]!, 1e-12));
  }
});

test("analyze retrouve les ondes d'un signal", () => {
  const source = { offset: 0.5, waves: [{ frequency: 3, amplitude: 2, phase: 1 }, { frequency: 7, amplitude: 0.5, phase: 4 }] };
  const found = canonicalize(analyze(sampleRange(source, { step: 1 / 64, count: 64 }), { harmonics: 10 }));
  same(source, found);
  const strong = found.waves.filter((w) => w.amplitude > 1e-9);
  assert.deepEqual(strong.map((w) => w.frequency), [3, 7]);
  near(strong[1]!.phase, 4);
  assert.throws(() => analyze([]), RangeError);
  assert.throws(() => analyze([1, 2, 3, 4], { harmonics: 3 }), RangeError);
});
