/*
 * Prépare la démonstration mobile avec le paquet réel, tel qu'il serait livré.
 *   npm run demo:install   installe apps/mobile
 *   npm run demo:web       la rassemble en une seule page, apps/mobile/dist/index.html
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildPackage, NAME } from "./build-package.ts";

export const ROOT = fileURLToPath(new URL("../", import.meta.url));
export const APP = join(ROOT, "apps/mobile");
export const SDKS = ["54", "58"] as const;
export type Sdk = (typeof SDKS)[number];

const ENV = { ...process.env, CI: "1", EXPO_NO_TELEMETRY: "1", EXPO_OFFLINE: "1" };
export function run(command: string, args: string[], cwd: string): string {
  try {
    return execFileSync(command, args, { cwd, env: ENV, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1e8 });
  } catch (error) {
    const { stdout, stderr } = error as { stdout: string; stderr: string };
    throw new Error(`${command} ${args.join(" ")}\n${stdout}\n${stderr}`.slice(-6000));
  }
}

/** Fichiers tirés du dépôt plutôt que recopiés : la scène de démonstration et les polices en texte. */
export function generate(app: string): void {
  const out = join(app, "src/generated");
  mkdirSync(out, { recursive: true });
  const scene = readFileSync(join(ROOT, "apps/motion/src/scene.ts"), "utf8").replace(/"@sinus\/(\w+)"/g, `"${NAME}/$1"`);
  writeFileSync(join(out, "scene.ts"), scene);
  const font = (name: string) => JSON.stringify(readFileSync(join(ROOT, `fonts/${name}.snf`)).toString("base64"));
  writeFileSync(join(out, "fonts.ts"), `const DATA = { literata: ${font("literata")}, inter: ${font("inter")} };
const DIGITS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function fontBytes(name: keyof typeof DATA): Uint8Array {
  const text = DATA[name].replace(/=+$/, "");
  const out = new Uint8Array(Math.floor((text.length * 3) / 4));
  let [bits, count, at] = [0, 0, 0];
  for (const c of text) {
    bits = ((bits << 6) | DIGITS.indexOf(c)) & 0xffff;
    count += 6;
    if (count >= 8) out[at++] = (bits >> (count -= 8)) & 255;
  }
  return out;
}
`);
}

export function install(app: string, archive: string): void {
  generate(app);
  run("npm", ["ci", "--no-audit", "--no-fund"], app);
  run("npm", ["install", "--no-save", "--no-audit", "--no-fund", archive], app);
}

/** Copie l'application ailleurs, avec les dépendances de la version d'Expo voulue. */
export function copyApp(sdk: Sdk, to: string): void {
  cpSync(APP, to, { recursive: true, filter: (path) => !/apps.mobile.(node_modules|dist|expo-54|\.expo|android|ios|src.generated)(\W|$)/.test(path) });
  if (sdk === "54") for (const file of ["package.json", "package-lock.json"]) cpSync(join(APP, "expo-54", file), join(to, file));
}

function web(): void {
  const out = join(APP, "dist");
  rmSync(out, { recursive: true, force: true });
  run("npx", ["expo", "export", "--platform", "web", "--output-dir", "dist"], APP);
  const folder = join(out, "_expo/static/js/web");
  const [script] = readdirSync(folder);
  const code = readFileSync(join(folder, script!), "utf8").replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--");
  const html = readFileSync(join(out, "index.html"), "utf8").replace(/<script src="[^"]*"[^>]*><\/script>/, () => `<script>${code}</script>`);
  if (!html.includes(code)) throw new Error("page inattendue : script introuvable");
  rmSync(out, { recursive: true });
  mkdirSync(out);
  writeFileSync(join(out, "index.html"), html.replace('lang="en"', 'lang="fr"'));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === "web") web();
  else install(APP, buildPackage());
}
