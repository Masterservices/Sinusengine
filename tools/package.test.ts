/* `npm run test:package` : le paquet s'installe et fonctionne dans un projet neuf, sans réseau. */
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";
import { buildPackage, MODULES, NAME, VERSION } from "./build-package.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const project = mkdtempSync(join(tmpdir(), "sinus-"));
const installed = join(project, "node_modules", NAME);
const NPM = ["--offline", "--no-audit", "--no-fund", "--cache", join(project, "cache")];
const run = (command: string, args: string[]) => execFileSync(command, args, { cwd: project, encoding: "utf8" });
let file = "";

before(() => {
  file = buildPackage();
  cpSync(file, join(project, basename(file)));
  writeFileSync(join(project, "package.json"), '{ "private": true, "type": "module" }');
  run("npm", ["install", ...NPM, `./${basename(file)}`]);
});
after(() => rmSync(project, { recursive: true, force: true }));

test("le paquet ne contient que ce qui est prévu", () => {
  const files = readdirSync(installed, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
    .map((f) => join(f.parentPath, f.name).slice(installed.length + 1).replaceAll("\\", "/"));
  for (const f of files) {
    assert.match(f, /^(LICENSE|README\.md|package\.json|dist\/(core|shape|motion|typography)\/[\w-]+\.(js|d\.ts)|fonts\/\w+(\.snf|-LICENSE\.txt))$/);
    if (/\.(js|ts|json)$/.test(f)) assert.doesNotMatch(readFileSync(join(installed, f), "utf8"), /@sinus\/|\/home\/|sourceMappingURL/, f);
  }
  for (const font of files.filter((f) => f.endsWith(".snf"))) assert.ok(files.includes(font.replace(".snf", "-LICENSE.txt")), font);
  assert.ok(files.includes("LICENSE"));
});

test("version, licence, aucune dépendance, publication sur npm impossible", () => {
  const manifest = JSON.parse(readFileSync(join(installed, "package.json"), "utf8"));
  assert.equal(manifest.version, VERSION);
  assert.equal(manifest.private, true);
  assert.equal(manifest.license, "SEE LICENSE IN LICENSE");
  assert.equal(manifest.dependencies, undefined);
});

test("chaque module se charge et calcule", () => {
  writeFileSync(join(project, "use.js"), `
    import { readFileSync } from "node:fs";
    import { sample } from "${NAME}/core";
    import { ellipse, shapeBounds } from "${NAME}/shape";
    import { poseAt } from "${NAME}/motion";
    import { layoutText, SinusFont, STYLES } from "${NAME}/typography";
    const font = new SinusFont(readFileSync(new URL(import.meta.resolve("${NAME}/fonts/literata.snf"))));
    console.log(JSON.stringify([
      sample({ waves: [{ frequency: 1, amplitude: 2, phase: 0 }] }, 0.25),
      Math.round(shapeBounds(ellipse([0, 0], 5), 0.001).maxX),
      poseAt({ x: 3 }, 0).transform[4],
      layoutText(font, "fin", { size: 20, style: STYLES.reading, ligatures: true }).lines[0].glyphs.length,
    ]));`);
  assert.deepEqual(JSON.parse(run("node", ["use.js"])), [2, 5, 3, 2]);
});

test("les types sont utilisables, et une erreur est bien signalée", () => {
  const check = (code: string) => {
    writeFileSync(join(project, "types.ts"), code);
    return spawnSync(join(ROOT, "node_modules/.bin/tsc"), ["--noEmit", "--strict", "--ignoreConfig", "--module", "nodenext", "--target", "es2023", "--lib", "es2023,dom", "--types", "", "types.ts"], { cwd: project, encoding: "utf8" });
  };
  const all = MODULES.map((m) => `import * as ${m} from "${NAME}/${m}";`).join("\n");
  const good = check(`${all}\nconst n: number = core.sample({ waves: [] }, 0); motion.poseAt({ x: n }, 0); shape.polygon([[0, 0], [1, 0], [0, 1]]); typography.STYLES.reading;`);
  assert.equal(good.status, 0, good.stdout);
  assert.match(check(`${all}\ncore.sample("texte", 0);`).stdout, /TS2345/);
});

test("un paquet modifié est refusé", () => {
  const path = join(project, basename(file));
  const good = readFileSync(path);
  // Une archive valide, dont un seul mot a changé : seule l'empreinte peut le voir.
  const content = gunzipSync(good);
  const at = content.indexOf("Moteur");
  assert.ok(at > 0);
  content.write("MOTEUR", at);
  writeFileSync(path, gzipSync(content));
  // Un cache neuf : sinon npm réutiliserait la bonne copie.
  const result = spawnSync("npm", ["ci", "--offline", "--loglevel", "error", "--cache", join(project, "cache2")], { cwd: project, encoding: "utf8" });
  writeFileSync(path, good);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /EINTEGRITY/);
});

test("deux assemblages donnent exactement le même fichier", () => {
  const first = readFileSync(file);
  assert.deepEqual(readFileSync(buildPackage()), first);
});
