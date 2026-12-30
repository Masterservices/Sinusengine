/*
 * node tools/check-results.ts <apk> <dossier> avant : reproduit, sur l'APK 8382bc5, la perte du journal et les mesures qui
 * continuent après « Arrêter ». Constate, sans rien exiger. Android simulé seulement : lit les fichiers privés de l'application.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const APP = "demo.sinusengine";
const FILES = `/data/data/${APP}/files`;
const [apk, folder, mode] = process.argv.slice(2);
assert.ok(apk && folder && mode, "usage : check-results.ts <apk> <dossier> <avant>");
mkdirSync(folder, { recursive: true });
(process.stdout as unknown as { _handle?: { setBlocking?(on: boolean): void } })._handle?.setBlocking?.(true);

const adb = (...args: string[]) => execFileSync("adb", args, { encoding: "utf8", maxBuffer: 1e8 });
const shell = (command: string) => adb("shell", `${command} || true`).trim();
const bytes = (file: string): Buffer => execFileSync("adb", ["exec-out", `cat '${file}' 2>/dev/null`], { maxBuffer: 1e8 });
const log = () => adb("logcat", "-d", "-s", "ReactNativeJS:V", "AndroidRuntime:E");
const capture = (name: string) => writeFileSync(join(folder, `${name}.png`), execFileSync("adb", ["exec-out", "screencap", "-p"], { maxBuffer: 1e8 }));
const say = (text: string) => console.log(`RELEVÉ ${text}`);
const count = (text: string, what: RegExp) => [...text.matchAll(what)].length;

async function until(what: string, seconds: number, ready: () => boolean): Promise<void> {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(500)) {
    assert.doesNotMatch(log(), /SINUS_ERREUR|FATAL EXCEPTION/);
    if (ready()) return;
  }
  capture("echec");
  throw new Error(`rien après ${seconds} s : ${what}\n${log().slice(-3000)}`);
}

type Box = readonly [number, number, number, number];
function screen(): Map<string, Box> {
  const found = new Map<string, Box>();
  for (let i = 0; i < 5 && !found.size; i++) {
    shell("rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml >/dev/null 2>&1");
    for (const [node] of shell("cat /sdcard/ui.xml 2>/dev/null").matchAll(/<node [^>]*>/g)) {
      const box = node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)!.slice(1).map(Number) as unknown as Box;
      for (const key of ["text", "content-desc"]) {
        const label = node.match(new RegExp(` ${key}="([^"]+)"`))?.[1];
        if (label && box[2] > box[0] && box[3] > box[1]) found.set(label, box);
      }
    }
  }
  return found;
}
const swipe = (from: number, to: number) => adb("shell", "input", "swipe", "500", String(from), "500", String(to), "300");
async function top(): Promise<void> {
  for (let i = 0; i < 4; i++) swipe(800, 2000);
  await sleep(800);
}
async function find(name: string): Promise<Box> {
  for (let i = 0; i < 8; i++) {
    const box = screen().get(name);
    if (box) return box;
    swipe(1600, 1000);
    await sleep(700);
  }
  capture("introuvable");
  throw new Error(`introuvable : ${name}\n${[...screen().keys()].join(" | ").slice(0, 1500)}`);
}
const touch = ([x1, y1, x2, y2]: Box) => void adb("shell", "input", "tap", String((x1 + x2) >> 1), String((y1 + y2) >> 1));
async function tap(name: string): Promise<void> {
  await top();
  touch(await find(name));
}

async function open(page = "Audit"): Promise<void> {
  adb("shell", "am", "start", "-W", "-a", "android.intent.action.MAIN", "-c", "android.intent.category.LAUNCHER", "-n", `${APP}/.MainActivity`);
  await sleep(6000);
  touch(await find(page));
  await until(`page ${page}`, 30, () => log().includes(`SINUS_PAGE ${page.toLowerCase()}`));
  await sleep(1500);
}
const close = () => void adb("shell", "am", "force-stop", APP);

async function booted(): Promise<void> {
  await sleep(4000);
  execFileSync("adb", ["wait-for-device"], { timeout: 240_000 });
  for (const end = Date.now() + 240_000; ; await sleep(2000)) {
    try {
      if (adb("shell", "getprop sys.boot_completed").trim() === "1") break;
    } catch {
      // Le téléphone redémarre encore.
    }
    assert.ok(Date.now() < end, "le téléphone ne redémarre pas");
  }
  await root();
  adb("shell", "input", "keyevent", "82");
  await sleep(6000);
}
async function root(): Promise<void> {
  adb("root");
  await sleep(2500);
  execFileSync("adb", ["wait-for-device"], { timeout: 60_000 });
  assert.equal(shell("id -u"), "0", "ces essais demandent un simulateur qui donne tous les droits");
}
/** Coupure brutale : le système s'arrête sans écrire ce qu'il gardait en mémoire. */
async function powerCut(): Promise<void> {
  try {
    execFileSync("adb", ["shell", "echo b > /proc/sysrq-trigger"], { timeout: 5000 });
  } catch {
    // La connexion tombe avec le téléphone.
  }
  await booted();
}
const sha = (data: Buffer) => createHash("sha256").update(data).digest("hex").slice(0, 12);
/** Le journal de 8382bc5, lu hors de l'application. */
function oldJournal(): string {
  const data = bytes(`${FILES}/audit.json`);
  let state = "illisible";
  try {
    const lines = (JSON.parse(data.toString() || "{}") as { lines?: string[] }).lines;
    state = lines ? `lisible, ${lines.length} lignes` : "vide";
  } catch {
    // Dit par `state`.
  }
  return `${data.length} octets, dont ${data.filter((b) => b === 0).length} nuls, ${state}, empreinte ${sha(data)}`;
}

adb("install", "-r", apk);
await root();
say(`système de fichiers : ${shell("mount | grep ' /data '").slice(0, 160)}`);
adb("logcat", "-c");
await open();
if (mode === "avant") await before();
else throw new Error(`mode inconnu : ${mode}`);

async function before(): Promise<void> {
  const ended = () => count(log(), /SINUS_RESULTATS/g);
  const lines = () => [...log().matchAll(/(\d\d:\d\d:\d\d)\.\d+ .*?SINUS_LIGNE (.*)/g)].map((m) => `${m[1]} ${m[2]!.slice(0, 110)}`).filter((l) => !/Brut|Parallélisme, [14]/.test(l));

  // La suite faite sur le Huawei : mesure arrêtée, relancée aussitôt, puis dix minutes.
  await tap("Mesurer le parallélisme");
  await sleep(8000);
  await tap("Arrêter");
  await until("arrêt", 20, () => ended() === 1);
  await tap("Mesurer le parallélisme");
  await until("fin de la seconde mesure", 400, () => ended() === 2);
  await tap("Dix minutes");
  const start = Date.now();
  while (ended() < 3 && Date.now() - start < 400_000) await sleep(2000);
  say(`dix minutes : ${ended() === 3 ? `terminées après ${Math.round((Date.now() - start) / 1000)} s` : "toujours en cours après 400 s"}`);
  lines().forEach(say);
  capture("avant-arret");
  if (ended() < 3) await tap("Arrêter");
  await sleep(3000);

  say(`journal avant fermeture : ${oldJournal()}`);
  close();
  say(`après fermeture forcée : ${oldJournal()}`);
  await open();
  say(`après réouverture : ${oldJournal()}`);

  for (const wait of [0, 1, 3, 6, 12]) {
    await tap("Mesurer le parallélisme");
    await sleep(1500);
    touch(await find("Arrêter"));
    await sleep(700 + wait * 1000);
    say(`coupure ${wait} s après la dernière écriture, avant : ${oldJournal()}`);
    await powerCut();
    say(`coupure ${wait} s après la dernière écriture, au redémarrage : ${oldJournal()}`);
    await open();
    say(`coupure ${wait} s après la dernière écriture, page rouverte : ${oldJournal()}`);
  }

  for (const [name, command] of [["coupé à la moitié", "truncate -s $(($(stat -c %s F) / 2)) F"], ["rempli de zéros", "dd if=/dev/zero of=F bs=$(stat -c %s F) count=1 2>/dev/null"]] as const) {
    close();
    shell(command.replaceAll("F", `${FILES}/audit.json`));
    say(`journal ${name}, avant ouverture : ${oldJournal()}`);
    await open();
    say(`journal ${name}, après ouverture : ${oldJournal()}`);
  }
  capture("avant-journal");
}
