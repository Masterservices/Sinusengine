/*
 * node tools/check-results.ts <apk> <dossier> <mode> [ancien.apk] : arrêt des mesures et conservation des résultats de la page
 * Audit. Android simulé seulement : lit les fichiers privés de l'application.
 *
 * avant : reproduit, sur l'APK 8382bc5, la perte du journal et les mesures qui continuent après « Arrêter ». Constate, sans rien exiger.
 * arret : arrêts immédiats, pendant chaque mesure, puis lancements successifs.
 * conservation : installation par-dessus l'ancien APK, fermetures forcées, redémarrage, coupures brutales, fichiers abîmés.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { crc32 } from "node:zlib";

const APP = "demo.sinusengine";
const FILES = `/data/data/${APP}/files`;
const [apk, folder, mode, oldApk] = process.argv.slice(2);
assert.ok(apk && folder && mode, "usage : check-results.ts <apk> <dossier> <avant | arret | conservation> [ancien.apk]");
mkdirSync(folder, { recursive: true });
(process.stdout as unknown as { _handle?: { setBlocking?(on: boolean): void } })._handle?.setBlocking?.(true);

const adb = (...args: string[]) => execFileSync("adb", args, { encoding: "utf8", maxBuffer: 1e8 });
const shell = (command: string) => adb("shell", `${command} || true`).trim();
const bytes = (file: string): Buffer => execFileSync("adb", ["exec-out", `cat '${file}' 2>/dev/null`], { maxBuffer: 1e8 });
/** `logcat -c` ne vide pas toujours tout : seul compte ce qui suit la dernière marque. */
const log = () => adb("logcat", "-d", "-s", "ReactNativeJS:V", "AndroidRuntime:E").split(/^.*SINUS_MARQUE.*$/m).at(-1)!;
const mark = () => void adb("shell", "logcat -c; log -t ReactNativeJS SINUS_MARQUE");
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
  for (let i = 0; i < 12; i++) {
    const shown = screen();
    if (shown.has(name)) return shown.get(name)!;
    // Le simulateur lui-même est parfois bloqué après un démarrage. Notre application, elle, ne doit jamais l'être.
    const stuck = [...shown.keys()].find((t) => /isn.t responding/.test(t));
    if (stuck) {
      assert.doesNotMatch(stuck, /Sinus/, stuck);
      say(`simulateur : ${stuck}`);
      touch(shown.get("Wait")!);
      await sleep(8000);
      continue;
    }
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
  await sleep(20_000);
  shell("wm dismiss-keyguard");
  await sleep(2000);
}
async function root(): Promise<void> {
  for (const end = Date.now() + 90_000; ; await sleep(2000)) {
    try {
      if (adb("shell", "id -u").trim() === "0") return;
      adb("root");
    } catch {
      // La connexion se coupe pendant le changement.
    }
    assert.ok(Date.now() < end, "ces essais demandent un simulateur qui donne tous les droits");
  }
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
  let state = "";
  try {
    const lines = (JSON.parse(data.toString() || "{}") as { lines?: string[] }).lines;
    state = lines ? `lisible, ${lines.length} lignes` : "vide";
  } catch (e) {
    state = `ILLISIBLE (${String(e).slice(0, 90)})`;
  }
  return `${data.length} octets, dont ${data.filter((b) => b === 0).length} nuls, ${state}, empreinte ${sha(data)}`;
}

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
  writeFileSync(join(folder!, "avant-audit.json"), bytes(`${FILES}/audit.json`));
  say(`fin du fichier : ${bytes(`${FILES}/audit.json`).toString().slice(-420)}`);
  close();
  say(`après fermeture forcée : ${oldJournal()}`);
  await open();
  say(`après réouverture : ${oldJournal()}`);

  for (const wait of [0, 3, 12]) {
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

/** Le journal de la nouvelle version, relu ici avec un autre programme que celui de l'application. */
interface Lines {
  readonly name: string;
  readonly rows: readonly string[];
  readonly damaged: number;
  readonly sha: string;
}
function journals(): Lines[] {
  return shell(`ls ${FILES}/journal`).split(/\s+/).filter((n) => /^audit-\d+\.txt$/.test(n)).sort().map((name) => {
    const data = bytes(`${FILES}/journal/${name}`);
    const rows: string[] = [];
    let damaged = 0;
    for (let from = 0; from < data.length;) {
      const end = data.indexOf(10, from);
      const line = data.subarray(from, end < 0 ? data.length : end);
      if (end >= 0 && line.length >= 10 && line.subarray(0, 9).toString("latin1") === `${crc32(line.subarray(9)).toString(16).padStart(8, "0")} `) rows.push(line.subarray(9).toString());
      else damaged += line.length + (end < 0 ? 0 : 1);
      from = end < 0 ? data.length : end + 1;
    }
    return { name, rows, damaged, sha: sha(data) };
  });
}
const healthy = (what: string) => {
  const all = journals();
  assert.equal(all.reduce((n, j) => n + j.damaged, 0), 0, `journal abîmé : ${what}`);
  return all;
};
/** Chaque fichier déjà fini doit être identique, octet pour octet. */
function unchanged(before: readonly Lines[], after: readonly Lines[], what: string): void {
  for (const old of before) assert.equal(after.find((j) => j.name === old.name)?.sha, old.sha, `${old.name} a changé : ${what}`);
}
const shas = (files: string) => shell(`cd ${FILES} && sha256sum ${files} 2>/dev/null`);

/** Temps de processeur du fil de mesure, en centièmes de seconde. */
const busy = () => Number(shell(`for t in /proc/$(pidof ${APP})/task/*; do grep -q sinus-mesure $t/comm && cut -d' ' -f14 $t/stat; done`).split("\n")[0] || 0);
const printed = () => [...log().matchAll(/SINUS_LIGNE (.*)/g)].map((m) => m[1]!.trim());
const finished = () => count(log(), /SINUS_RESULTATS/g);

let place: Box | null = null;
/** Lance une mesure, puis touche « Arrêter » après `wait` ms. */
async function startAndStop(plan: string, wait: number): Promise<void> {
  mark();
  await tap(plan);
  await until(`début : ${plan}`, 40, () => log().includes(`Mesure « ${plan} »`));
  await sleep(wait);
  // La place du bouton est la même pour toutes les mesures animées : lue une fois, puis réutilisée.
  // Pendant certaines animations, la page n'est jamais assez immobile pour être lue.
  const animated = plan !== "Mesurer le parallélisme";
  const at = (animated && place) || (await find("Arrêter"));
  if (animated) place = at;
  // Le bouton paraît un peu après le début : on touche jusqu'à ce qu'il réponde, et chaque instant est noté.
  const times: number[] = [];
  const touched = Date.now();
  while (!finished()) {
    assert.ok(times.length < 12, `« Arrêter » ne répond pas : ${plan}\n${log().slice(-2000)}`);
    times.push(Date.now() - touched);
    touch(at);
    await sleep(700);
  }
  const clock = (what: RegExp) => {
    const t = log().split("\n").findLast((l) => what.test(l))!.match(/(\d+):(\d+):(\d+\.\d+)/)!;
    return Number(t[1]) * 3600 + Number(t[2]) * 60 + Number(t[3]);
  };
  const lasted = clock(/SINUS_RESULTATS/) - clock(/SINUS_LIGNE Mesure « /);
  if (times.length > 1 || !wait) say(`${plan} : arrêtée ${lasted.toFixed(1)} s après son début, ${times.length} toucher(s)`);
  const lines = printed();
  assert.ok(lines.some((l) => /^Fin : arrêté avec le bouton, travaux restants 0 ;/.test(l)), lines.join("\n"));
  const [work, seen] = [busy(), lines.length];
  await sleep(2500);
  assert.ok(busy() - work <= 1, `le fil de mesure travaille encore : ${plan}`);
  assert.equal(printed().length, seen, `une mesure arrêtée écrit encore : ${plan}\n${printed().slice(seen).join("\n")}`);
}
async function complete(plan: string, seconds: number): Promise<string[]> {
  mark();
  await tap(plan);
  await until(`résultats : ${plan}`, seconds, () => finished() === 1);
  const lines = printed();
  assert.ok(lines.some((l) => /^Fin : terminé ;/.test(l)), lines.join("\n"));
  assert.doesNotMatch(lines.join("\n"), /échec|NaN|undefined/);
  return lines;
}

async function stops(): Promise<void> {
  // Pendant chaque mesure, au début puis au milieu.
  for (const [plan, wait] of [["Mesurer le parallélisme", 0], ["Mesurer le parallélisme", 9000], ["Dix minutes", 2000], ["Dix minutes", 9000], ["Changer de texte", 4000], ["Vérifier les pixels", 6000], ["Comparer les versions", 5000], ["Cycle de vie de la version 3", 4000]] as const) {
    await startAndStop(plan, wait);
    say(`arrêt réel, ${plan}, après ${wait} ms : aucun travail, aucune ligne ensuite`);
  }
  // La suite qui échouait : mesure arrêtée, relancée aussitôt et complète, puis dix minutes non perturbées.
  await startAndStop("Mesurer le parallélisme", 3000);
  const parallel = await complete("Mesurer le parallélisme", 400);
  assert.equal(parallel.filter((l) => l.startsWith("Parallélisme, ")).length, 9);
  assert.equal(parallel.filter((l) => l.startsWith("Brut, écart")).length, 9);
  await startAndStop("Mesurer le parallélisme", 3000);
  mark();
  await tap("Dix minutes");
  await sleep(150_000);
  assert.equal(finished(), 0, `dix minutes interrompues par une ancienne mesure\n${printed().join("\n")}`);
  const during = printed();
  assert.equal(during.filter((l) => /^Minute \d+ :/.test(l)).length, 2, during.join("\n"));
  assert.ok(during.every((l) => /^(Mesure|Minute)/.test(l)), during.join("\n"));
  say("dix minutes lancées juste après un arrêt : toujours en cours après 150 s, aucune ligne étrangère");
  touch(place!);
  await until("arrêt des dix minutes", 20, () => finished() === 1);
  // Départs et arrêts rapprochés.
  for (let i = 0; i < 10; i++) await startAndStop(i % 2 ? "Dix minutes" : "Mesurer le parallélisme", 0);
  say("dix lancements arrêtés aussitôt : aucun travail restant");
  // Page quittée pendant une mesure, puis nouvelle mesure complète.
  mark();
  await tap("Mesurer le parallélisme");
  await sleep(3000);
  await top();
  touch(await find("Ondes"));
  await until("page Ondes", 20, () => log().includes("SINUS_PAGE ondes"));
  await sleep(1500);
  const work = busy();
  await sleep(2000);
  assert.ok(busy() - work <= 1, "le fil de mesure travaille encore après avoir quitté la page");
  touch(await find("Audit"));
  await sleep(2500);
  const pixels = (await complete("Vérifier les pixels", 600)).filter((l) => /pixels : /.test(l));
  assert.equal(pixels.length, 7);
  for (const l of pixels) assert.equal(count(l, /(Référence|\. [^,]*?(, peinte? comme la référence)?) 0(,| pixel)/g), 6, l);
  say("après tous ces arrêts : 0 pixel différent sur 7 textes et 6 versions");
  const all = healthy("après les arrêts");
  say(`journal : ${all.length} fichier, ${all[0]!.rows.length} lignes, 0 octet abîmé`);
  capture("arret");
}

async function keeping(): Promise<void> {
  // Des résultats de l'ancienne version, journal abîmé par elle compris.
  await tap("Mesurer le parallélisme");
  await until("mesure de l'ancienne version", 400, () => finished() === 1);
  await sleep(1500);
  touch(await find("Audit"));
  await top();
  touch(await find("Limites"));
  await sleep(2500);
  say(`ancien journal : ${oldJournal()}`);
  close();
  // Un journal illisible et une archive, comme sur un téléphone qui a servi.
  shell(`cd ${FILES} && cp -p audit.json audit-archive-1.json && truncate -s $(($(stat -c %s audit.json) - 7)) audit.json`);
  const old = shas("audit*.json limites.json temoin.txt");
  assert.equal(old.split("\n").length, 4, old);
  const data = bytes(`${FILES}/audit.json`);

  adb("install", "-r", apk!);
  mark();
  await open();
  assert.equal(shas("audit*.json limites.json"), old.split("\n").slice(0, 3).join("\n"), "un ancien fichier a changé");
  const sums = bytes(`${FILES}/sauvegardes/SHA256SUMS`).toString().trim().split("\n");
  assert.equal(sums.length, 4, sums.join("\n"));
  for (const line of old.split("\n")) assert.ok(sums.some((l) => l.startsWith(line.slice(0, 64)) && l.endsWith(`-${line.slice(66)}`)), `pas de copie : ${line}`);
  const copy = sums.find((l) => l.endsWith("-audit.json"))!.slice(66);
  assert.ok(bytes(`${FILES}/sauvegardes/${copy}`).equals(data));
  await find("Partager l’ancien audit.json");
  await find("Partager l’ancien audit-archive-1.json");
  say("installé par-dessus 8382bc5 : 4 anciens fichiers copiés et vérifiés, originaux inchangés, dont un illisible");
  capture("conservation-anciens");

  let known = healthy("première ouverture");
  /** Rouvre et vérifie que les journaux précédents n'ont pas changé. */
  const reopen = async (what: string) => {
    const before = journals();
    mark();
    await open();
    const after = journals();
    unchanged(before, after, what);
    assert.equal(after.length, before.length + 1, what);
    known = after;
    return { before, after };
  };
  const old4 = () => assert.equal(shas("audit*.json limites.json"), old.split("\n").slice(0, 3).join("\n"), "un ancien fichier a changé");

  // Fermetures forcées, à des moments différents d'une mesure qui écrit souvent.
  for (const wait of [500, 9000, 21_000, 33_000]) {
    mark();
    await tap("Vérifier les pixels");
    await sleep(wait);
    close();
    const lines = printed();
    const { before, after } = await reopen(`fermeture forcée après ${wait} ms`);
    const last = before.at(-1)!;
    for (const l of lines) assert.ok(last.rows.some((r) => r.slice(1).trim() === l), `ligne perdue : ${l}`);
    assert.equal(last.damaged, 0);
    assert.ok(after.at(-1)!.rows.some((r) => r.startsWith("LINTERROMPU pendant")), after.at(-1)!.rows.join("\n"));
    say(`fermeture forcée après ${wait} ms : ${lines.length} lignes annoncées, toutes gardées, essai interrompu signalé`);
  }

  // Redémarrage ordinaire du téléphone pendant une mesure, puis coupures brutales juste après une écriture.
  for (const [what, cut] of [["redémarrage", async () => (adb("reboot"), booted())], ["coupure brutale 1", powerCut], ["coupure brutale 2", powerCut], ["coupure brutale 3", powerCut]] as const) {
    mark();
    await tap("Vérifier les pixels");
    await until("une première scène", 120, () => count(log(), /, pixels : /g) >= 1);
    if (what !== "redémarrage") await sleep(1000);
    const lines = printed();
    const before = journals();
    await cut();
    const found = journals();
    unchanged(before.slice(0, -1), found, what);
    const last = found.find((j) => j.name === before.at(-1)!.name)!;
    const kept = lines.filter((l) => last.rows.some((r) => r.slice(1).trim() === l)).length;
    say(`${what} : ${kept} lignes gardées sur ${lines.length}, ${last.damaged} octets abîmés`);
    assert.equal(kept, lines.length, `lignes perdues : ${what}`);
    await reopen(what);
    old4();
  }

  // Fichiers abîmés exprès : signalés, laissés tels quels, et le reste se lit.
  close();
  const [half, zero] = [known[1]!, known[2]!];
  shell(`cd ${FILES}/journal && truncate -s $(($(stat -c %s ${half.name}) / 2)) ${half.name}`);
  shell(`cd ${FILES}/journal && dd if=/dev/zero of=${zero.name} bs=1 seek=20 count=200 conv=notrunc 2>/dev/null`);
  const { after } = await reopen("fichiers abîmés");
  const [cut, hole] = [after.find((j) => j.name === half.name)!, after.find((j) => j.name === zero.name)!];
  assert.ok(cut.damaged > 0 && hole.damaged > 0);
  assert.ok(hole.rows.length > 0 && hole.rows.length < zero.rows.length);
  await top();
  const shown = [...screen().keys()].filter((t) => t.startsWith("JOURNAL ABÎMÉ"));
  assert.equal(shown.length, 2, `fichiers abîmés mal signalés\n${shown.join("\n")}`);
  say(`fichiers abîmés exprès : signalés, inchangés ; ${hole.rows.length} lignes récupérées sur ${zero.rows.length}`);
  capture("conservation-abime");

  // La copie dans Téléchargements, relue hors de l'application.
  mark();
  await tap("Enregistrer une copie");
  await until("copie", 60, () => log().includes("SINUS_COPIE"));
  const told = log().match(/SINUS_COPIE (.*)/)![1]!;
  const [, name, files, sum] = told.match(/Téléchargements\/(\S+), (\d+) fichiers, .* empreinte (\w+)/) ?? assert.fail(told);
  const zip = bytes(`/sdcard/Download/${name}`);
  assert.equal(createHash("sha256").update(zip).digest("hex"), sum);
  writeFileSync(join(folder!, "copie.zip"), zip);
  const checked = execFileSync("sh", ["-c", "rm -rf copie && mkdir copie && cd copie && unzip -q ../copie.zip && sha256sum -c EMPREINTES.txt"], { cwd: folder, encoding: "utf8" });
  assert.equal(count(checked, /: OK$/gm), Number(files));
  say(`copie dans Téléchargements : ${files} fichiers, tous conformes à leur empreinte`);

  // Ranger ne déplace et n'efface rien, même après une réouverture.
  await tap("Ranger l’audit");
  await sleep(1000);
  close();
  await reopen("journal rangé");
  await top();
  await find("Partager l’archive 1");
  old4();
  assert.match(printed().join("\n") + known.at(-1)!.rows.join("\n"), /toutes conformes à leur empreinte/);
  say(`fin : ${known.length} ouvertures, aucun fichier ancien changé`);
}

// En dernier : tout ce qui précède est défini.
if (mode === "conservation") assert.ok(oldApk, "l'ancien APK est nécessaire");
adb("install", "-r", mode === "conservation" ? oldApk! : apk);
await root();
say(`système de fichiers : ${shell("mount | grep ' /data '").slice(0, 160)}`);
mark();
await open();
if (mode === "avant") await before();
else if (mode === "arret") await stops();
else if (mode === "conservation") await keeping();
else throw new Error(`mode inconnu : ${mode}`);
