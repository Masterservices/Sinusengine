/*
 * node tools/check-apk.ts demo.apk captures/ : essaie l'APK sur l'Android branché ou simulé, comme le ferait une personne.
 * Installation, ouverture par l'icône, passage par les six pages au toucher, comparaison des deux affichages au pixel près,
 * mesures, retour aux résultats, puis panne provoquée du nouvel affichage.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const APP = "demo.sinusengine";
const PAGES = ["Formes", "Ondes", "Lettres", "Mouvement", "Polices", "Vitesse"];
const [apk, folder] = process.argv.slice(2);
assert.ok(apk && folder, "usage : check-apk.ts <apk> <dossier>");
mkdirSync(folder, { recursive: true });

const adb = (...args: string[]) => execFileSync("adb", args, { encoding: "utf8", maxBuffer: 1e8 });
const log = () => adb("logcat", "-d", "-s", "ReactNativeJS:V", "AndroidRuntime:E");
const capture = (name: string) => writeFileSync(join(folder, `${name}.png`), execFileSync("adb", ["exec-out", "screencap", "-p"], { maxBuffer: 1e8 }));

async function until(what: string, seconds: number, ready: () => boolean): Promise<void> {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(500)) {
    assert.doesNotMatch(log(), /SINUS_ERREUR|FATAL EXCEPTION/);
    if (ready()) return;
  }
  throw new Error(`rien après ${seconds} s : ${what}\n${log()}`);
}

type Box = [x1: number, y1: number, x2: number, y2: number];
/** Cadre des éléments visibles. Demande une page immobile. */
function screen(): Map<string, Box> {
  adb("shell", "uiautomator", "dump", "/sdcard/ui.xml");
  const found = new Map<string, Box>();
  for (const [node] of adb("shell", "cat", "/sdcard/ui.xml").matchAll(/<node [^>]*>/g)) {
    const box = node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)!.slice(1).map(Number) as Box;
    for (const key of ["text", "content-desc"]) {
      const label = node.match(new RegExp(` ${key}="([^"]+)"`))?.[1];
      if (label && box[2] > box[0] && box[3] > box[1]) found.set(label, box);
    }
  }
  return found;
}
const tap = (box: Box | undefined, name: string) => {
  assert.ok(box, `introuvable à l'écran : ${name}`);
  adb("shell", "input", "tap", String(Math.round((box[0] + box[2]) / 2)), String(Math.round((box[1] + box[3]) / 2)));
};
/** Cherche un élément en faisant défiler la page vers le bas. */
async function reach(name: string): Promise<Box> {
  for (let i = 0; i < 6; i++) {
    const box = screen().get(name);
    if (box) return box;
    adb("shell", "input", "swipe", "500", "1600", "500", "1000", "400");
    await sleep(800);
  }
  throw new Error(`introuvable en défilant : ${name}`);
}

/** Pixels d'un cadre, tels qu'affichés. */
function pixels([x1, y1, x2, y2]: Box): Buffer {
  const raw = execFileSync("adb", ["exec-out", "screencap"], { maxBuffer: 1e8 });
  const [width, height] = [raw.readUInt32LE(0), raw.readUInt32LE(4)];
  const head = raw.length - width * height * 4;
  return Buffer.concat(Array.from({ length: y2 - y1 }, (_, i) => raw.subarray(head + ((y1 + i) * width + x1) * 4, head + ((y1 + i) * width + x2) * 4)));
}
function different(a: Buffer, b: Buffer): number {
  assert.equal(a.length, b.length);
  let count = 0;
  for (let i = 0; i < a.length; i += 4) if (a.readUInt32LE(i) !== b.readUInt32LE(i)) count++;
  return count;
}
const pageShown = (name: string) => log().trimEnd().split("\n").filter((l) => l.includes("SINUS_PAGE")).at(-1)?.endsWith(` ${name.toLowerCase()}`) ?? false;

adb("install", "-r", apk);
const permissions: string[] = adb("shell", "dumpsys", "package", APP).match(/android\.permission\.\w+/g) ?? [];
console.log(`Autorisations : ${[...new Set(permissions)].join(", ") || "aucune"}`);
assert.ok(!permissions.includes("android.permission.INTERNET"), "l'APK ne doit pas demander Internet");

adb("logcat", "-c");
console.log(adb("shell", "am", "start", "-W", "-a", "android.intent.action.MAIN", "-c", "android.intent.category.LAUNCHER", "-n", `${APP}/.MainActivity`).match(/TotalTime: \d+/)?.[0], "ms");
await until("première page", 60, () => pageShown("Formes"));
await sleep(1500);
const tabs = screen();
capture("1-formes");
for (const [i, page] of PAGES.entries()) {
  if (i === 0) continue;
  tap(tabs.get(page), page);
  await until(`page ${page}`, 20, () => pageShown(page));
  await sleep(2500);
  capture(`${i + 1}-${page.toLowerCase()}`);
  console.log(`Page ${page} : ouverte`);
}

// Les deux affichages, page immobile, à deux instants. Le bouton garde sa place : on l'arrête sans relire la page, qui bouge.
const drawn = new Map<string, Buffer>();
const toggle = screen().get("Animation : non");
for (const moment of ["départ", "après une seconde d'animation"]) {
  if (moment !== "départ") {
    tap(toggle, "Animation");
    await sleep(1000);
    tap(toggle, "Animation");
  }
  for (const scene of ["Bateau", "Mot", "Phrase"]) {
    tap(screen().get(scene), scene);
    const [old, recent] = [await shot("Ancien affichage", scene), await shot("Nouvel affichage", scene)];
    drawn.set(`${scene}, ${moment}`, old);
    const count = different(old, recent);
    console.log(`Pixels, ${scene}, ${moment} : ${count} différents sur ${old.length / 4}`);
    assert.equal(count, 0);
    if (moment === "départ") capture(`7-nouvel-affichage-${scene.toLowerCase()}`);
  }
}
async function shot(display: string, scene: string): Promise<Buffer> {
  tap(screen().get(display), display);
  await sleep(1500);
  return pixels(screen().get(`Dessin : ${scene}`)!);
}
const [a, b] = ["départ", "après une seconde d'animation"].map((m) => drawn.get(`Phrase, ${m}`)!);
assert.ok(different(a!, b!) > 100, "l'image n'a pas bougé : la comparaison ne prouve rien");

async function measure(button: string, seconds: number, name: string): Promise<string> {
  adb("logcat", "-c");
  tap(await reach(button), button);
  await until(`résultats : ${button}`, seconds, () => log().includes("SINUS_RESULTATS"));
  await sleep(1000);
  capture(name);
  const results = [...log().matchAll(/SINUS_LIGNE (.*)/g)].map((m) => m[1]!).join("\n");
  console.log(results);
  writeFileSync(join(folder, `${name}.txt`), results + "\n");
  assert.match(results, /Contrôles : (\d+) sur \1 identiques/);
  assert.match(results, /exactement comme la version d’avant/);
  assert.match(results, /Nouvel affichage : (\d+) coordonnées sur \1 identiques/);
  assert.match(results, /images affichées par seconde/);
  assert.match(results, /mémoire Java/);
  assert.doesNotMatch(results, /échec/);
  return results;
}
assert.match(await measure("Comparer les deux affichages (2 min)", 480, "8-affichages"), /composant : calcul/);
await measure("Mesurer les calculs (2 min)", 420, "9-calculs");

// Les résultats restent consultables après un détour par une autre page.
tap(tabs.get("Formes"), "Formes");
await until("retour à Formes", 20, () => pageShown("Formes"));
tap(tabs.get("Vitesse"), "Vitesse");
await until("retour à Vitesse", 20, () => pageShown("Vitesse"));
await sleep(1000);
await reach("Partager les résultats");
assert.doesNotMatch(log(), /SINUS_ERREUR|FATAL EXCEPTION/);
console.log("Résultats conservés, aucune erreur");

// Panne provoquée : l'application doit reprendre seule l'ancienne méthode, et dessiner la même image.
adb("shell", "am", "force-stop", APP);
adb("logcat", "-c");
adb("shell", "am", "start", "-W", "-a", "android.intent.action.VIEW", "-d", "sinusdemo://secours", APP);
await until("retour à l'ancienne méthode", 60, () => log().includes("SINUS_SECOURS"));
await sleep(2000);
const place = screen().get("Dessin : Phrase");
assert.ok(place, "dessin introuvable après la panne");
assert.equal(different(pixels(place), drawn.get("Phrase, départ")!), 0);
capture("10-secours");
assert.doesNotMatch(log(), /SINUS_ERREUR|FATAL EXCEPTION/);
console.log(`Panne provoquée : ${log().match(/SINUS_SECOURS (.*)/)![1]}. Ancienne méthode reprise, même image`);
