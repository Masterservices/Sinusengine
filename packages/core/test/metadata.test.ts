import assert from "node:assert/strict";
import { test } from "node:test";
import { canonicalize, compose, deserialize, encodeCompact, normalize, sample, serialize, transform } from "../src/index.ts";
import type { Metadata, SinusSignal } from "../src/index.ts";
import { random } from "./helpers.ts";

const metadata = { titre: "Été 漢 😀 \"\\\n\u007f", n: [1, 2.5, -1e-300, null, true], outil: { version: "1.0", vide: {} } };
const signal: SinusSignal = { waves: [{ frequency: 2, amplitude: 1, phase: 0.5 }], offset: 0.25, metadata };

test("les métadonnées survivent à un aller-retour exact", () => {
  for (const bits of [32, 64] as const) assert.deepStrictEqual(deserialize(serialize(signal, { bits })), signal);
  assert.deepStrictEqual(deserialize(serialize({ ...signal, metadata: {} })).metadata, {});
});

test("sans métadonnées, le fichier reste en version 1", () => {
  const { metadata: _, ...plain } = signal;
  assert.equal(serialize(plain)[3], 1);
  assert.equal(serialize(signal)[3], 2);
  assert.ok(!("metadata" in deserialize(serialize(plain))));
});

test("elles ne changent pas la courbe et suivent le signal", () => {
  for (const s of [transform(signal, { gain: 2 }), canonicalize(signal), normalize(signal)]) assert.equal(s.metadata, metadata);
  assert.equal(sample(signal, 0.3), sample({ ...signal, metadata: {} }, 0.3));
  assert.ok(!("metadata" in compose([signal, signal])));
  assert.ok(!("metadata" in deserialize(encodeCompact(signal).bytes)));
});

test("la version 2 du format ne change pas", () => {
  const hex = Buffer.from(serialize({ waves: [], metadata: { a: "é" } }, { bits: 32 })).toString("hex");
  assert.equal(hex, "534e530201" + "20" + "00" + "00000000" + "01" + "02" + "0e" + Buffer.from('{"a":"\\u00e9"}').toString("hex"));
});

test("ce que JSON perdrait est refusé", () => {
  const cycle: Record<string, unknown> = {};
  cycle.moi = cycle;
  const bad = [[], "texte", null, { a: undefined }, { a: NaN }, { a: -0 }, { a: new Date() }, { a: () => 1 }, { a: [, 1] }, { a: 1n }, cycle];
  for (const value of bad) assert.throws(() => serialize({ ...signal, metadata: value as unknown as Metadata }), RangeError);
});

test("blocs inconnus : pair ignoré, impair refusé", () => {
  const bytes = [...serialize(signal)];
  const { metadata: _, ...plain } = signal;
  const count = serialize(plain).length; // place du nombre de blocs
  assert.equal(bytes[count], 1);
  bytes[count] = 2;
  assert.deepStrictEqual(deserialize(Uint8Array.from([...bytes, 4, 3, 9, 9, 9])), signal);
  assert.throws(() => deserialize(Uint8Array.from([...bytes, 5, 0])), /version plus récente/);
  assert.throws(() => deserialize(Uint8Array.from([...bytes, 2, 2, 0x7b, 0x7d])), /double/);
});

test("un fichier à métadonnées abîmé lève une RangeError", () => {
  const good = serialize(signal);
  const next = random(50);
  for (let n = 0; n < good.length; n++) assert.throws(() => deserialize(good.subarray(0, n)), RangeError);
  for (let i = 0; i < 3000; i++) {
    const bad = good.slice();
    bad[Math.floor(next() * bad.length)] = Math.floor(next() * 256);
    try {
      deserialize(bad);
    } catch (error) {
      assert.ok(error instanceof RangeError, String(error));
    }
  }
});
