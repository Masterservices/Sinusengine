/*
 * node tools/check-apk.ts demo.apk captures/ : essaie l'APK sur l'Android branché ou simulé, comme le ferait une personne.
 * Installation, ouverture par l'icône, passage par les six pages au toucher, mesure, puis retour aux résultats.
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

/** Place à l'écran des éléments visibles. Demande une page immobile. */
function screen(): Map<string, [number, number]> {
  adb("shell", "uiautomator", "dump", "/sdcard/ui.xml");
  const found = new Map<string, [number, number]>();
  for (const [node] of adb("shell", "cat", "/sdcard/ui.xml").matchAll(/<node [^>]*>/g)) {
    const [x1, y1, x2, y2] = node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/)!.slice(1).map(Number) as [number, number, number, number];
    for (const key of ["text", "content-desc"]) {
      const label = node.match(new RegExp(` ${key}="([^"]+)"`))?.[1];
      if (label && x2 > x1 && y2 > y1) found.set(label, [(x1 + x2) / 2, (y1 + y2) / 2]);
    }
  }
  return found;
}
const tap = (place: [number, number] | undefined, name: string) => {
  assert.ok(place, `introuvable à l'écran : ${name}`);
  adb("shell", "input", "tap", ...place.map((v) => String(Math.round(v))));
};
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

tap(screen().get("Mesure complète (2 min)"), "Mesure complète");
await until("résultats", 420, () => log().includes("SINUS_RESULTATS"));
await sleep(1000);
capture("7-resultats");
const results = [...log().matchAll(/SINUS_LIGNE (.*)/g)].map((m) => m[1]!).join("\n");
console.log(results);
writeFileSync(join(folder, "resultats.txt"), results + "\n");
assert.match(results, /Contrôles : (\d+) sur \1 identiques/);
assert.match(results, /exactement comme la version d’avant/);
assert.match(results, /images affichées par seconde/);
assert.match(results, /mémoire créée/);

// Les résultats restent consultables après un détour par une autre page.
tap(tabs.get("Formes"), "Formes");
await until("retour à Formes", 20, () => pageShown("Formes"));
tap(tabs.get("Vitesse"), "Vitesse");
await until("retour à Vitesse", 20, () => pageShown("Vitesse"));
await sleep(1000);
const back = [...screen().keys()];
assert.ok(back.some((t) => t.startsWith("Contrôles :")) && back.includes("Partager les résultats"), "résultats perdus en changeant de page");
assert.doesNotMatch(log(), /SINUS_ERREUR|FATAL EXCEPTION/);
console.log("Résultats conservés, aucune erreur");
