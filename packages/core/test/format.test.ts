import assert from "node:assert/strict";
import { test } from "node:test";
import { analyze, bound, deserialize, encodeCompact, sample, serialize } from "../src/index.ts";
import type { SinusSignal } from "../src/index.ts";
import { random, randomSignal } from "./helpers.ts";

const hex = (bytes: Uint8Array) => Buffer.from(bytes).toString("hex");

function worst(a: SinusSignal, b: SinusSignal, duration: number): number {
  let error = 0;
  for (let i = 0; i <= 2000; i++) {
    const t = duration * (i / 1000 - 1);
    error = Math.max(error, Math.abs(sample(a, t) - sample(b, t)));
  }
  return error;
}

test("Precision 64 bits : aller-retour exact", () => {
  const next = random(10);
  for (const count of [0, 1, 200]) {
    const signal = randomSignal(next, count);
    assert.deepStrictEqual(deserialize(serialize(signal)), signal);
  }
  const extreme = { offset: -0, waves: [{ frequency: Number.MAX_VALUE, amplitude: Number.MIN_VALUE, phase: -0 }] };
  assert.deepStrictEqual(deserialize(serialize(extreme)), extreme);
});

test("Precision 32 bits : arrondi simple, dépassement refusé", () => {
  const signal = randomSignal(random(11), 5);
  const back = deserialize(serialize(signal, { bits: 32 }));
  assert.equal(back.waves[2]!.phase, Math.fround(signal.waves[2]!.phase));
  assert.throws(() => serialize({ waves: [], offset: 1e300 }, { bits: 32 }), RangeError);
});

test("Compact respecte l'erreur annoncée", () => {
  const next = random(12);
  for (const harmonic of [true, false]) {
    for (const part of [0.1, 0.01, 1e-4, 1e-6]) {
      for (const duration of [0.5, 10]) {
        const signal = randomSignal(next, 16, harmonic);
        const tolerance = bound(signal) * part;
        const { bytes, maxError, mode } = encodeCompact(signal, { tolerance, duration });
        assert.equal(mode, harmonic ? "harmonic" : "free");
        assert.ok(maxError <= tolerance);
        assert.ok(worst(signal, deserialize(bytes), duration) <= maxError);
      }
    }
  }
});

test("Compact harmonique : l'erreur ne grandit pas avec t", () => {
  const signal = randomSignal(random(13), 16, true);
  const { bytes, maxError } = encodeCompact(signal, { duration: 1 });
  assert.ok(worst(signal, deserialize(bytes), 5000) <= maxError);
});

test("Compact reconnaît les harmoniques d'une base quelconque", () => {
  const next = random(14);
  const signal = analyze(Array.from({ length: 64 }, next), { period: 0.7 });
  assert.equal(encodeCompact(signal).mode, "harmonic");
  assert.throws(() => encodeCompact(randomSignal(next, 4), { mode: "harmonic" }), RangeError);
});

test("Compact est plus léger que Precision", () => {
  const signal = randomSignal(random(15), 32, true);
  assert.ok(encodeCompact(signal).bytes.length * 4 < serialize(signal).length);
});

test("Compact : signal vide, constant, tolérance impossible", () => {
  assert.deepEqual(deserialize(encodeCompact({ waves: [] }).bytes), { waves: [], offset: 0 });
  assert.deepEqual(deserialize(encodeCompact({ waves: [], offset: 7 }).bytes), { waves: [], offset: 7 });
  assert.throws(() => encodeCompact(randomSignal(random(16), 3), { tolerance: 0 }), RangeError);
  assert.throws(() => encodeCompact({ waves: [{ frequency: 1, amplitude: Infinity, phase: 0 }] }), RangeError);
  const big = { frequency: 1, amplitude: Number.MAX_VALUE, phase: 0 };
  assert.throws(() => encodeCompact({ waves: [big, { ...big, frequency: 2 }] }), /trop grand/);
});

test("la version 1 des formats ne change pas", () => {
  const signal = { offset: 0.5, waves: [{ frequency: 1, amplitude: 1, phase: 0 }, { frequency: 3, amplitude: 0.25, phase: Math.PI }] };
  assert.equal(
    hex(serialize(signal, { bits: 32 })),
    "534e530101" + "20" + "02" + "0000003f" + "0000803f0000803f00000000" + "000040400000803edb0f4940",
  );
  assert.equal(
    hex(encodeCompact(signal, { tolerance: 0.02 }).bytes),
    "534e530102" + "00" + "04" + "02" + "000000000000e03f" + "000000000000f03f" + "000000000000f03f" + "0102" + "0f84",
  );
});

test("des données abîmées lèvent une RangeError, jamais autre chose", () => {
  const next = random(17);
  const signal = randomSignal(next, 8);
  for (const good of [serialize(signal), encodeCompact(signal).bytes]) {
    for (let n = 0; n < good.length; n++) assert.throws(() => deserialize(good.subarray(0, n)), RangeError);
    assert.throws(() => deserialize(Uint8Array.from([...good, 0])), RangeError);
    const future = good.slice();
    future[3] = 3;
    assert.throws(() => deserialize(future), /version 3/);
    for (let i = 0; i < 3000; i++) {
      const bad = good.slice();
      bad[Math.floor(next() * bad.length)] = Math.floor(next() * 256);
      try {
        deserialize(bad);
      } catch (error) {
        assert.ok(error instanceof RangeError, String(error));
      }
    }
  }
  const huge = [0x53, 0x4e, 0x53, 1, 1, 64, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x7f];
  assert.throws(() => deserialize(Uint8Array.from(huge)), /tronquées/);
});
