/* `npm run package` : assemble les quatre modules en un seul paquet, dans release/. Même code, même fichier à l'octet près. */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
export const MODULES = ["core", "shape", "motion", "typography"] as const;
export const NAME = "@masterservices/sinusengine";
export const VERSION: string = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version;
const run = (command: string, args: string[], cwd = ROOT) => execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });

/** Rend le chemin du .tgz. */
export function buildPackage(): string {
  const release = join(ROOT, "release");
  const out = join(release, "package");
  rmSync(release, { recursive: true, force: true });
  // Un ancien dist/ pourrait contenir des fichiers dont la source n'existe plus.
  for (const m of MODULES) rmSync(join(ROOT, "packages", m, "dist"), { recursive: true, force: true });
  run("npm", ["run", "-s", "build"]);

  for (const m of MODULES) cpSync(join(ROOT, "packages", m, "dist"), join(out, "dist", m), { recursive: true });
  for (const file of readdirSync(join(out, "dist"), { recursive: true, encoding: "utf8" })) {
    if (!/\.(js|d\.ts)$/.test(file)) continue;
    const path = join(out, "dist", file);
    const code = readFileSync(path, "utf8").replace(/(["'])@sinus\/(\w+)\1/g, (_, quote, name) => {
      const target = relative(dirname(path), join(out, "dist", name, "index.js")).replaceAll("\\", "/");
      return quote + (target.startsWith(".") ? target : `./${target}`) + quote;
    });
    writeFileSync(path, code);
  }
  mkdirSync(join(out, "fonts"));
  for (const file of readdirSync(join(ROOT, "fonts"))) {
    if (/\.snf$|-LICENSE\.txt$/.test(file)) cpSync(join(ROOT, "fonts", file), join(out, "fonts", file));
  }
  cpSync(join(ROOT, "LICENSE"), join(out, "LICENSE"));
  cpSync(join(ROOT, "tools/package-readme.md"), join(out, "README.md"));
  const entry = (m: string) => [`./${m}`, { types: `./dist/${m}/index.d.ts`, default: `./dist/${m}/index.js` }];
  writeFileSync(join(out, "package.json"), JSON.stringify({
    name: NAME,
    version: VERSION,
    description: "Moteur génératif fondé sur a · sin(2πft + p) : signaux, formes, mouvement, typographie.",
    private: true, // npm refuse alors de le publier
    license: "SEE LICENSE IN LICENSE",
    type: "module",
    sideEffects: false,
    exports: { ...Object.fromEntries(MODULES.map(entry)), "./fonts/*": "./fonts/*" },
    files: ["dist", "fonts"],
  }, null, 2) + "\n");

  const [{ filename }] = JSON.parse(run("npm", ["pack", "--json", "--pack-destination", release], out));
  const file = join(release, filename);
  writeFileSync(join(release, "SHA256SUMS"), `${createHash("sha256").update(readFileSync(file)).digest("hex")}  ${filename}\n`);
  return file;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = buildPackage();
  console.log(`${relative(ROOT, file)} : ${Math.round(readFileSync(file).length / 1024)} Ko\n${readFileSync(join(ROOT, "release/SHA256SUMS"), "utf8")}`);
}
