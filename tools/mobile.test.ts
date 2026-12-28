/*
 * `SDK=58 HERMES=/chemin/hermes npm run test:mobile` : essaie le paquet dans une vraie application Expo.
 * Sans HERMES, l'exécution dans Hermes est ignorée, et signalée comme telle.
 * PACKAGE désigne un paquet déjà assemblé ; UPDATE_EXPECTED=1 réécrit les résultats de référence, à relire.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { buildPackage, NAME } from "./build-package.ts";
import { APP, copyApp, install, run, SDKS } from "./mobile.ts";
import type { Sdk } from "./mobile.ts";

const sdk = (process.env.SDK ?? "58") as Sdk;
assert.ok(SDKS.includes(sdk), "SDK doit valoir 54 ou 58");
const HERMES = process.env.HERMES;
const PLATFORMS = ["android", "ios"] as const;
const app = realpathSync(mkdtempSync(join(tmpdir(), `sinus-expo${sdk}-`)));
type Results = Record<string, string | number[]>;
const EXPECTED = join(APP, "src/expected.json");

before(() => {
  copyApp(sdk, app);
  install(app, process.env.PACKAGE ?? buildPackage());
});
after(() => rmSync(app, { recursive: true, force: true }));

const files = (folder: string) => readdirSync(folder, { recursive: true, encoding: "utf8" }).map((f) => join(folder, f));
/** Assemble avec Metro, l'outil d'Expo ; rend le fichier JavaScript compilé pour Hermes. */
function bundle(entry: string, platform: string): string[] {
  const manifest = JSON.parse(readFileSync(join(app, "package.json"), "utf8"));
  writeFileSync(join(app, "package.json"), JSON.stringify({ ...manifest, main: entry }));
  const out = `out-${entry.replace(/\W/g, "")}-${platform}`;
  run("npx", ["expo", "export", "--platform", platform, "--output-dir", out], app);
  return files(join(app, out));
}

const runner = (print: string) => `import { fontBytes } from "./src/generated/fonts";
import { failures, runChecks } from "./src/checks";
import { differences, SCENE_NAMES } from "./src/methods";
import { compare } from "./src/nativeScene";
import { LONG_NAMES } from "./src/longTexts";
import { SinusFont } from "${NAME}/typography";
import expected from "./src/expected.json";
const fonts = { literata: new SinusFont(fontBytes("literata")), inter: new SinusFont(fontBytes("inter")) };
const results = runChecks(fonts);
// Chaque optimisation, seule puis combinée, contre les tracés de la version 82bd262.
const changed = differences(fonts, Array.from({ length: 25 }, (_, i) => i * 0.37));
// Les données envoyées au composant Android, contre les mêmes tracés.
for (const name of SCENE_NAMES) changed.push(...compare(name, fonts, Array.from({ length: 25 }, (_, i) => i * 0.41)).differences);
for (const name of LONG_NAMES) changed.push(...compare(name, fonts, [1.3]).differences);
${print}(JSON.stringify({ results, failed: [...failures(results, expected as any), ...changed] }));
`;

test("versions prévues, et aucune dépendance ajoutée par le moteur", () => {
  const version = (name: string) => JSON.parse(readFileSync(join(app, "node_modules", name, "package.json"), "utf8"));
  assert.match(version("expo").version, new RegExp(`^${sdk}\\.`));
  assert.equal(version(NAME).dependencies, undefined);
  assert.equal(version(NAME).peerDependencies, undefined);
  // tools/build-hermes.sh compile une version précise : elle doit rester celle que demande React Native.
  const [file, wanted] = sdk === "54" ? ["sdks/.hermesversion", /^(\S+)/] as const : ["sdks/hermes-engine/version.properties", /HERMES_VERSION_NAME=(\S+)/] as const;
  const name = readFileSync(join(app, "node_modules/react-native", file), "utf8").match(wanted)![1]!;
  assert.match(readFileSync(join(APP, "../../tools/build-hermes.sh"), "utf8"), new RegExp(`${name.replaceAll(".", "\\.")};`));
});

test("types TypeScript de l'application", () => {
  run("npx", ["tsc", "--noEmit"], app);
});

test("Node donne les résultats attendus", () => {
  writeFileSync(join(app, "node.ts"), runner("console.log"));
  run(join(APP, "../../node_modules/.bin/esbuild"), ["node.ts", "--bundle", "--platform=node", "--outfile=node.cjs"], app);
  const { results, failed } = JSON.parse(run("node", ["node.cjs"], app)) as { results: Results; failed: string[] };
  for (const [name, value] of Object.entries(results)) assert.doesNotMatch(String(value), /échec/, name);
  if (process.env.UPDATE_EXPECTED) writeFileSync(EXPECTED, JSON.stringify(results, null, 1).replace(/\n\s+(-?\d)/g, " $1").replace(/(\d)\n\s+\]/g, "$1 ]") + "\n");
  else assert.deepEqual(failed, []);
});

for (const platform of PLATFORMS) {
  test(`${platform} : l'application complète s'assemble, polices comprises`, () => {
    const made = bundle("index.ts", platform);
    assert.equal(made.filter((f) => f.endsWith(".hbc")).length, 1);
    const metadata = JSON.parse(readFileSync(made.find((f) => f.endsWith("metadata.json"))!, "utf8"));
    assert.equal(metadata.fileMetadata[platform].assets.filter((a: { ext: string }) => a.ext === "snf").length, 2);
  });

  test(`${platform} : Hermes donne les mêmes résultats que Node`, { skip: HERMES ? false : "HERMES non fourni" }, () => {
    // Le Hermes d'Expo 54 n'a pas TextDecoder : Expo fournit le sien au démarrage de l'application.
    const decoder = sdk === "54" ? 'import { TextDecoder } from "expo/src/winter/TextDecoder";\n(globalThis as any).TextDecoder = TextDecoder;\nrequire("./hermes");\n' : 'require("./hermes");\n';
    writeFileSync(join(app, "hermes.ts"), runner("(globalThis as any).print"));
    writeFileSync(join(app, "start.ts"), decoder);
    const code = bundle("start.ts", platform).find((f) => f.endsWith(".hbc"))!;
    const output = run(HERMES!, ["-b", code], app);
    const { failed } = JSON.parse(output.split("\n").find((l) => l.startsWith("{"))!) as { failed: string[] };
    assert.deepEqual(failed, []);
  });
}
