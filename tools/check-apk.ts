/*
 * node tools/check-apk.ts demo.apk captures/ [limites | audit | ecran | cycle | texte | duree-<caractères>] : essaie l'APK sur l'Android branché ou simulé, comme le ferait une personne.
 * Installation, ouverture par l'icône, passage par les six pages au toucher, comparaison des méthodes au pixel près,
 * mesures, retour aux résultats, puis panne provoquée du composant natif.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { setTimeout as sleep } from "node:timers/promises";

const APP = "demo.sinusengine";
const PAGES = ["Formes", "Ondes", "Lettres", "Mouvement", "Polices", "Vitesse"];
const VARIANTS = ["Référence", "1. Lettres", "1 bis. Lettres, peinte comme la référence", "2. Tracé partagé", "2 bis. Tracé partagé, peint comme la référence", "3. Hors écran"];
const [apk, folder, suite] = process.argv.slice(2);
assert.ok(apk && folder, "usage : check-apk.ts <apk> <dossier>");
mkdirSync(folder, { recursive: true });
// Sans cela, process.exit coupe les dernières lignes quand la sortie est un tube.
(process.stdout as unknown as { _handle?: { setBlocking?(on: boolean): void } })._handle?.setBlocking?.(true);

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

/** De quoi comprendre un échec : fenêtre active, processus, capture. */
function state(name: string): void {
  console.log(`État, ${name} : ${adb("shell", "dumpsys window | grep -m2 -E 'mCurrentFocus|mFocusedApp' || true").trim().replace(/\s+/g, " ")} ; processus ${adb("shell", `pidof ${APP} || true`).trim() || "aucun"}`);
  capture(`etat-${name}`);
}

type Box = [x1: number, y1: number, x2: number, y2: number];
/** Cadre des éléments visibles. Demande une page immobile. */
function screen(): Map<string, Box> {
  const found = new Map<string, Box>();
  // Effacé d'abord : si la lecture échoue, l'ancienne page ne doit pas être prise pour la nouvelle.
  const page = retry("lecture de la page", () => {
    adb("shell", "rm", "-f", "/sdcard/ui.xml");
    const said = adb("shell", "uiautomator dump /sdcard/ui.xml 2>&1 || true").trim();
    assert.ok(adb("shell", "ls /sdcard/ui.xml 2>/dev/null || true").trim(), said);
    return adb("shell", "cat", "/sdcard/ui.xml");
  });
  for (const [node] of page.matchAll(/<node [^>]*>/g)) {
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
  state("introuvable");
  throw new Error(`introuvable en défilant : ${name}\n${[...screen().keys()].join(" | ").slice(0, 1500)}`);
}

/** Recommence une lecture sans effet, quand le simulateur coupe ou répond mal. */
function retry<T>(name: string, read: () => T): T {
  for (let i = 1; ; i++) {
    try {
      return read();
    } catch (e) {
      if (i === 5) throw e;
      console.log(`Nouvel essai, ${name} : ${String(e).split("\n")[0]}`);
      execFileSync("adb", ["wait-for-device"], { timeout: 60_000 });
    }
  }
}

/** Un simulateur refuse parfois de vider son journal du premier coup. */
function clear(): void {
  retry("journal d'Android", () => adb("logcat", "-c"));
}

/** Pixels d'un cadre, tels qu'affichés. */
function pixels([x1, y1, x2, y2]: Box): Buffer {
  // Compressée sur l'appareil : dix mégaoctets par capture font tomber la connexion d'un simulateur.
  const raw = retry("capture d'écran", () => {
    const data = gunzipSync(execFileSync("adb", ["exec-out", "screencap | gzip -1"], { maxBuffer: 1e8 }));
    assert.ok(data.length > 12 && data.length >= data.readUInt32LE(0) * data.readUInt32LE(4) * 4, "capture vide ou coupée");
    return data;
  });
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

// Simulateur seulement : laisse lire l'adresse des objets natifs, qu'Android cache aux applications.
if (suite === "texte") adb("shell", "settings", "put", "global", "hidden_api_policy", "1");
clear();
console.log(adb("shell", "am", "start", "-W", "-a", "android.intent.action.MAIN", "-c", "android.intent.category.LAUNCHER", "-n", `${APP}/.MainActivity`).match(/TotalTime: \d+/)?.[0], "ms");
await until("première page", 60, () => pageShown("Formes"));
await sleep(1500);
const tabs = screen();
capture("1-formes");
if (suite === "limites") {
  await limits();
  process.exit(0);
}
if (suite && (["audit", "ecran", "cycle", "texte"].includes(suite) || suite.startsWith("duree-"))) {
  await audit(suite);
  process.exit(0);
}
for (const [i, page] of PAGES.entries()) {
  if (i === 0) continue;
  tap(tabs.get(page), page);
  await until(`page ${page}`, 20, () => pageShown(page));
  await sleep(2500);
  capture(`${i + 1}-${page.toLowerCase()}`);
  console.log(`Page ${page} : ouverte`);
}

// Les méthodes, page immobile, à deux instants. Le bouton garde sa place : on l'arrête sans relire la page, qui bouge.
const drawn: Buffer[] = [];
const toggle = screen().get("Animation : non");
for (const moment of ["départ", "après une seconde de composant natif"]) {
  if (moment !== "départ") {
    tap(screen().get("Composant natif"), "Composant natif");
    await sleep(500);
    tap(toggle, "Animation");
    await sleep(1000);
    tap(toggle, "Animation");
    await sleep(500);
  }
  for (const scene of ["Bateau", "Mot", "Phrase"]) {
    tap(screen().get(scene), scene);
    const original = await shot("D’origine", scene);
    for (const method of ["Actuelle", "Calcul en avance", "Composant natif"]) {
      const count = different(original, await shot(method, scene));
      console.log(`Pixels, ${scene}, ${moment}, ${method} : ${count} différents sur ${original.length / 4}`);
      assert.equal(count, 0);
    }
    drawn.push(original);
  }
}
capture("7-comparer");
// Six images toutes différentes : aucune capture n'a montré une scène ou un instant déjà vus.
drawn.forEach((a, i) => drawn.slice(i + 1).forEach((b) => assert.ok(different(a, b) > 100, "deux scènes ou deux instants identiques : la comparaison ne prouve rien")));
async function shot(method: string, scene: string): Promise<Buffer> {
  tap(screen().get(method), method);
  await sleep(1200);
  // Un simulateur lent peut encore montrer la scène précédente : attendre trois captures égales de suite.
  const box = screen().get(`Dessin : ${scene}`)!;
  const print = () => retry("empreinte", () => adb("shell", "screencap | md5sum"));
  let last = print();
  for (let same = 0, tries = 0; same < 2; tries++) {
    assert.ok(tries < 20, `l'image ne se stabilise pas : ${scene}, ${method}`);
    await sleep(700);
    const next = print();
    same = next === last ? same + 1 : 0;
    last = next;
  }
  return pixels(box);
}

/** Change de page. Un simulateur occupé perd parfois un toucher : c'est noté, et une application bloquée échoue toujours. */
async function go(page: string): Promise<void> {
  for (let i = 1; ; i++) {
    tap(tabs.get(page), page);
    try {
      return await until(`page ${page}`, 8, () => pageShown(page));
    } catch (e) {
      state(`toucher-${page}-${i}`);
      if (i === 3) throw e;
      console.log(`Toucher sans effet, ${page}, essai ${i}`);
    }
  }
}

/** Étape 0 du plan natif : textes longs, dix minutes, fermetures et réouvertures. */
async function limits(): Promise<void> {
  const open = async () => {
    adb("shell", "am", "start", "-W", "-a", "android.intent.action.MAIN", "-c", "android.intent.category.LAUNCHER", "-n", `${APP}/.MainActivity`);
    await sleep(6000);
    tap(screen().get("Limites"), "Limites");
    await until("page Limites", 20, () => pageShown("Limites"));
    await sleep(1500);
  };
  const run = async (name: string, seconds: number): Promise<string> => {
    clear();
    tap(await reach(name), name);
    // Moins de lectures du journal pendant une longue mesure.
    const block = () => log().split("SINUS_RESULTATS").slice(0, -1).find((part) => part.includes(`Mesure « ${name} »`));
    for (const end = Date.now() + seconds * 1000; !block(); await sleep(5000)) {
      assert.ok(Date.now() < end, `rien après ${seconds} s : ${name}`);
      assert.doesNotMatch(log(), /SINUS_ERREUR|FATAL EXCEPTION/);
      assert.notEqual(adb("shell", `pidof ${APP} || true`).trim(), "", "application fermée pendant la mesure");
    }
    const results = [...block()!.matchAll(/SINUS_LIGNE (.*)/g)].map((m) => m[1]!).join("\n");
    console.log(results);
    writeFileSync(join(folder!, `limites-${name[0]}.txt`), results + "\n");
    assert.doesNotMatch(results, /échec|non faite|Infinity|NaN|undefined/);
    assert.match(results, /Composant natif : (\d+) coordonnées sur \1 identiques/);
    return results;
  };
  await open();
  const long = await run("1. Textes de plus en plus longs (4 min)", 900);
  assert.equal([...long.matchAll(/JavaScript contre natif : 0 pixel/g)].length, 5);
  const lasting = await run("2. Dix minutes d’animation (11 min)", 900);
  assert.equal([...lasting.matchAll(/^Minute \d+ :/gm)].length, 10);
  assert.match(lasting, /mises en arrière-plan 0/);
  assert.match(lasting, /50 montages et démontages/);
  capture("limites-duree");

  // Une fermeture brutale pendant une mesure : la partie déjà faite doit rester lisible.
  tap(await reach("1. Textes de plus en plus longs (4 min)"), "textes longs");
  await sleep(15000);
  adb("shell", "am", "force-stop", APP);
  await open();
  await reach("Partager les limites");
  const texts = [...screen().keys()];
  assert.ok(texts.some((t) => /^Ouverture 2 /.test(t)), texts.join("\n"));
  assert.ok(texts.some((t) => /^Avant l’ouverture 2 : /.test(t)), texts.join("\n"));
  console.log(texts.filter((t) => /^(Ouverture|Avant)/.test(t)).join("\n"));
  capture("limites-reouverture");
  const again = await run("3. Vérifier après réouverture (30 s)", 240);
  assert.equal([...again.matchAll(/JavaScript contre natif : 0 pixel/g)].length, 3);
  // Page d'accueil puis retour : l'application continue sans être relancée.
  adb("shell", "input", "keyevent", "KEYCODE_HOME");
  await sleep(3000);
  adb("shell", "am", "start", "-W", "-a", "android.intent.action.MAIN", "-c", "android.intent.category.LAUNCHER", "-n", `${APP}/.MainActivity`);
  await sleep(2500);
  await run("3. Vérifier après réouverture (30 s)", 240);
  // Le journal enregistré, lu en faisant défiler jusqu'au bout.
  const seen = new Set<string>();
  for (let i = 0; i < 40 && ![...seen].some((t) => /interrompue/.test(t)); i++) {
    for (const t of screen().keys()) seen.add(t);
    adb("shell", "input", "swipe", "500", "1700", "500", "700", "300");
    await sleep(700);
  }
  assert.ok([...seen].some((t) => /ouverture 1 : interrompue pendant/.test(t)), "la mesure coupée n'est pas signalée");
  console.log("Fermetures et réouvertures : résultats conservés, mesure coupée signalée, rendu identique");
}


/** Instants où le système d'affichage a vraiment montré la fenêtre, en ms, lus hors de l'application. Il ne garde que les 128 derniers. */
function presentedBySystem(into: Set<number>): void {
  const names = adb("shell", "dumpsys", "SurfaceFlinger", "--list").split("\n").map((l) => l.trim().replace(/^RequestedLayerState\{(.*?) parentId.*$/, "$1")).filter((l) => l.includes(`${APP}/`));
  for (const name of names) {
    const rows = adb("shell", `dumpsys SurfaceFlinger --latency '${name.replaceAll("'", "")}'`).trim().split("\n").slice(1);
    // Voulu, réel, prêt ; un nombre géant : pas encore montré.
    for (const row of rows) {
      const real = Number(row.split(/\s+/)[1]) / 1e6;
      if (real > 0 && real < 1e12) into.add(Math.round(real * 100) / 100);
    }
  }
}

/** Audit des textes longs : la référence contre les trois optimisations. */
async function audit(suite: string): Promise<void> {
  const open = async () => {
    adb("shell", "am", "start", "-W", "-a", "android.intent.action.MAIN", "-c", "android.intent.category.LAUNCHER", "-n", `${APP}/.MainActivity`);
    await sleep(6000);
    tap(screen().get("Audit"), "Audit");
    await until("page Audit", 20, () => pageShown("Audit"));
    await sleep(1500);
  };
  const run = async (name: string, seconds: number, file: string, watch = () => {}): Promise<string> => {
    clear();
    tap(await reach(name), name);
    const block = () => log().split("SINUS_RESULTATS").slice(0, -1).find((part) => part.includes(`Mesure « ${name} »`));
    for (const end = Date.now() + seconds * 1000; !block(); await sleep(suite === "ecran" ? 1500 : 5000)) {
      watch();
      assert.ok(Date.now() < end, `rien après ${seconds} s : ${name}\n${log()}`);
      assert.doesNotMatch(log(), /SINUS_ERREUR|FATAL EXCEPTION/);
      assert.notEqual(adb("shell", `pidof ${APP} || true`).trim(), "", "application fermée pendant la mesure");
    }
    const results = [...block()!.matchAll(/SINUS_LIGNE (.*)/g)].map((m) => m[1]!).join("\n");
    console.log(results);
    writeFileSync(join(folder!, `${file}.txt`), results + "\n");
    assert.doesNotMatch(results, /échec|Infinity|NaN|undefined/);
    return results;
  };
  const identical = (results: string) => {
    assert.match(results, /Variantes : (\d+) coordonnées sur \1 identiques/);
    assert.equal([...results.matchAll(new RegExp(`pixels : ${VARIANTS.map((v) => `${v} 0`).join(", ")} pixel`, "g"))].length, 7);
  };
  await open();
  if (suite === "cycle") {
    const results = await run("Cycle de vie de la version 3", 600, "cycle");
    assert.equal([...results.matchAll(/^Cycle de vie, .* fils restants 0, partages interdits 0, pixels différents 0 puis 0$/gm)].length, 3);
    // Page quittée, puis application mise de côté, pendant une animation hors écran.
    for (let i = 0; i < 12; i++) {
      tap(await reach("3. Hors écran"), "version 3");
      tap(await reach("Dix minutes"), "dix minutes");
      await sleep(1000 + 300 * i);
      if (i % 2) {
        adb("shell", "input", "keyevent", "KEYCODE_HOME");
        await sleep(1000);
        adb("shell", "am", "start", "-W", "-a", "android.intent.action.MAIN", "-c", "android.intent.category.LAUNCHER", "-n", `${APP}/.MainActivity`);
        await sleep(1000);
      }
      await go("Ondes");
      await go("Audit");
      await sleep(1500);
    }
    assert.doesNotMatch(log(), /SINUS_ERREUR|FATAL EXCEPTION/);
    assert.notEqual(adb("shell", `pidof ${APP} || true`).trim(), "", "application fermée");
    capture("cycle");
    console.log("Pages quittées et application mise de côté pendant l'animation : aucune fermeture");
    await run("Vérifier les pixels", 600, "cycle-pixels").then(identical);
    return;
  }
  if (suite === "texte") {
    await run("Changer de texte", 1200, "texte");
    const parallel = await run("Mesurer le parallélisme", 600, "parallelisme");
    assert.equal([...parallel.matchAll(/^Brut, écart/gm)].length, 9);
    // Ranger ne perd rien : l'archive reste partageable.
    tap(await reach("Ranger l’audit"), "ranger");
    await reach("Partager l’archive 1");
    capture("texte");
    return;
  }
  if (suite === "ecran") {
    const real = new Set<number>();
    const results = await run("Comparer les versions", 1500, "ecran", () => presentedBySystem(real));
    identical(results);
    const lines = [...results.matchAll(/^Brut, (.*?) : de (\d+) à (\d+) ms, (\d+) images et (\d+) autres dessins/gm)].map(([, name, from, to, images, others]) => {
      const seen = [...real].filter((t) => t >= Number(from) - 1 && t <= Number(to) + 40).length;
      return `Affichage, ${name} : ${seen} images montrées selon le système, ${Number(images) + Number(others)} dessins selon l'application`;
    });
    console.log(lines.join("\n"));
    writeFileSync(join(folder!, "ecran-systeme.txt"), lines.join("\n") + "\n" + [...real].sort((a, b) => a - b).join(" ") + "\n");
    return;
  }
  if (suite.startsWith("duree-")) {
    tap(await reach(suite.slice(6)), suite);
    for (const version of ["2. Tracé partagé", "3. Hors écran"]) {
      tap(await reach(version), version);
      const results = await run("Dix minutes", 900, `${suite}-${version[0]}`);
      assert.equal([...results.matchAll(/^Minute \d+ :/gm)].length, 10);
      assert.match(results, /10 minutes complètes/);
      capture(`duree-${version[0]}`);
      // La page remonte seule : le bouton suivant est de nouveau visible.
      adb("shell", "input", "swipe", "500", "800", "500", "2000", "300");
      await sleep(1000);
    }
    return;
  }
  const compared = await run("Comparer les versions", 1500, "audit-versions");
  identical(compared);
  capture("audit-versions");
  adb("shell", "input", "swipe", "500", "800", "500", "2000", "300");
  await sleep(1000);
  // Une fermeture brutale pendant les dix minutes doit être signalée à la réouverture.
  tap(await reach("Dix minutes"), "dix minutes");
  await sleep(15000);
  adb("shell", "am", "force-stop", APP);
  await open();
  await reach("Partager l’audit");
  for (let i = 0; i < 6 && ![...screen().keys()].some((t) => /INTERROMPU pendant « Dix minutes, 2 000 caractères, Référence/.test(t)); i++) {
    adb("shell", "input", "swipe", "500", "1700", "500", "900", "300");
    await sleep(800);
  }
  const seen = [...screen().keys()];
  assert.ok(seen.some((t) => /INTERROMPU pendant « Dix minutes, 2 000 caractères, Référence/.test(t)), seen.join("\n"));
  console.log(seen.filter((t) => /INTERROMPU|Fermeture|début|exception/.test(t)).join("\n"));
  capture("audit-interrompu");
  for (let i = 0; i < 4; i++) adb("shell", "input", "swipe", "500", "800", "500", "2000", "200");
  await sleep(1000);
  identical(await run("Vérifier les pixels", 600, "audit-reouverture"));
}

async function measure(button: string, seconds: number, name: string): Promise<string> {
  clear();
  tap(await reach(button), button);
  // `logcat -c` ne vide pas toujours tout : prendre le bloc terminé qui porte le nom de cette mesure.
  const block = () => log().split("SINUS_RESULTATS").slice(0, -1).find((part) => part.includes(`Mesure « ${button} »`));
  await until(`résultats : ${button}`, seconds, () => block() !== undefined);
  await sleep(1000);
  capture(name);
  const results = [...block()!.matchAll(/SINUS_LIGNE (.*)/g)].map((m) => m[1]!).join("\n");
  console.log(results);
  writeFileSync(join(folder, `${name}.txt`), results + "\n");
  assert.match(results, /Contrôles : (\d+) sur \1 identiques/);
  assert.match(results, /exactement comme la version d’origine/);
  assert.match(results, /mémoire Java/);
  assert.doesNotMatch(results, /échec|non faite|Infinity|NaN/);
  return results;
}
const native = await measure("3. Comparer le composant natif (2 min)", 480, "11-natif");
assert.match(native, /Composant natif : (\d+) coordonnées sur \1 identiques/);
assert.equal([...native.matchAll(/A contre B, sur ce téléphone : 0 pixel/g)].length, 3);
assert.equal([...native.matchAll(/B, composant natif : .*composant : calcul .*une seule fois/g)].length, 6);
const stages = await measure("1. Mesurer chaque étape (2 min)", 420, "8-etapes");
// Chaque relevé doit réellement fonctionner : une durée nulle trahirait un point de mesure perdu.
assert.match(stages, /Phrase, animation : .*images affichées par seconde/);
assert.match(stages, /Phrase, animation : .*lecture du texte (?!0,0)/);
assert.match(stages, /Phrase, animation : .*dessin de react-native-svg (?!0,0)/);
const ahead = await measure("2. Comparer le calcul en avance (1 min)", 300, "9-avance");
assert.equal([...ahead.matchAll(/tracés vérifiés (\d+) sur \1 identiques/g)].length, 6);
await measure("Comparer les calculs déjà optimisés (2 min)", 420, "10-calculs");

// Les résultats restent consultables après un détour par une autre page.
tap(tabs.get("Formes"), "Formes");
await until("retour à Formes", 20, () => pageShown("Formes"));
tap(tabs.get("Vitesse"), "Vitesse");
await until("retour à Vitesse", 20, () => pageShown("Vitesse"));
await sleep(1000);
await reach("Partager les résultats");
assert.doesNotMatch(log(), /SINUS_ERREUR|FATAL EXCEPTION/);
console.log("Résultats conservés, aucune erreur");

// Panne provoquée : l'application doit reprendre seule la méthode actuelle, et dessiner la même image.
adb("shell", "am", "force-stop", APP);
clear();
adb("shell", "am", "start", "-W", "-a", "android.intent.action.VIEW", "-d", "sinusdemo://secours", APP);
await until("retour à la méthode actuelle", 60, () => log().includes("SINUS_SECOURS"));
await sleep(2500);
const place = screen().get("Dessin : Phrase");
assert.ok(place, "dessin introuvable après la panne");
capture("12-secours");
assert.equal(different(pixels(place), drawn[2]!), 0);
assert.doesNotMatch(log(), /SINUS_ERREUR|FATAL EXCEPTION/);
console.log(`Panne provoquée : ${log().match(/SINUS_SECOURS (.*)/)![1]}. Méthode actuelle reprise, même image`);
