import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import * as core from "../src/index.ts";

/** Ce que chaque paquet a le droit d'utiliser. Un nouveau paquet doit être déclaré ici. */
const ALLOWED: Record<string, readonly string[]> = {
  core: [],
  motion: ["@sinus/core", "@sinus/shape"],
  shape: ["@sinus/core"],
  typography: ["@sinus/core", "@sinus/shape"],
};
const packages = new URL("../../", import.meta.url);

test("chaque paquet ne dépend que de ce qui lui est permis", () => {
  assert.deepEqual(readdirSync(packages).sort(), Object.keys(ALLOWED).sort());
  for (const [name, allowed] of Object.entries(ALLOWED)) {
    const manifest = JSON.parse(readFileSync(new URL(`${name}/package.json`, packages), "utf8"));
    assert.deepEqual(Object.keys(manifest.dependencies ?? {}).sort(), [...allowed].sort(), name);
    const source = new URL(`${name}/src/`, packages);
    for (const file of readdirSync(source, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".ts"))) {
      const code = readFileSync(new URL(file, source), "utf8");
      const imports = [...code.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["']([^"']+)["']/g)].map((m) => m[1]!);
      for (const target of imports) {
        const inside = target.startsWith("./") || (target.startsWith("../") && new URL(target, new URL(file, source)).href.startsWith(source.href));
        assert.ok(inside || allowed.includes(target), `${name}/${file} importe ${target}`);
      }
    }
  }
});

test("Core, Shape et Motion n'utilisent ni page web, ni hasard, ni horloge", () => {
  for (const name of ["core", "shape", "motion"]) {
    const source = new URL(`${name}/src/`, packages);
    for (const file of readdirSync(source)) {
      assert.doesNotMatch(readFileSync(new URL(file, source), "utf8"), /\b(document|window|navigator|process|fetch|Date|performance)\s*[.(]|Math\.random/, file);
    }
  }
});

test("l'API publique du Core ne change pas par accident", () => {
  assert.deepEqual(Object.keys(core).sort(), [
    "ByteReader", "ByteWriter", "FORMAT_VERSION", "TAU", "analyze", "assertFinite", "assertMetadata", "bound", "canonicalize",
    "compose", "decodeLegacyWaves", "deserialize", "encodeCompact", "encodeLegacyWaves", "fromRadianSeries", "normalize", "rms", "sample",
    "sampleRange", "serialize", "transform", "wave",
  ]);
});
