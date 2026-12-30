/* Arrêt des mesures et lecture des journaux de la page Audit. node --test tools/results.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { groups, oldLines, parts, unfinished } from "../apps/mobile/src/results.ts";
import { launch, settle } from "../apps/mobile/src/run.ts";
import type { Run } from "../apps/mobile/src/run.ts";

const wait = (time: number) => new Promise<void>((r) => setTimeout(r, time));
/** Travail natif qu'on ne peut finir que de l'extérieur, comme une mesure sur un autre fil. */
function work() {
  let finish = () => {};
  let cancelled = 0;
  const done = new Promise<string>((r) => void (finish = () => r("vieux résultat")));
  return { begin: () => done, cancel: () => void cancelled++, finish: () => finish(), get cancelled() { return cancelled; } };
}

test("après un arrêt, ni résultat ni ligne, même si l'ancien travail répond plus tard", async () => {
  const native = work();
  const seen: string[] = [];
  const run = launch(async (r) => {
    const text = await r.wait(native.begin, native.cancel);
    r.line(text);
    return text;
  }, (t) => seen.push(t), (l) => seen.push(l));
  await wait(5);
  let ended = false;
  const stop = settle().then(() => (ended = true));
  await wait(20);
  assert.equal(native.cancelled, 1, "le travail natif doit être prévenu");
  assert.equal(ended, false, "l'arrêt attend la vraie fin");
  native.finish();
  await stop;
  await wait(10);
  assert.ok(run.stopped);
  assert.deepEqual(seen, []);
});

test("la mesure suivante attend la vraie fin de la précédente, nettoyage compris", async () => {
  const native = work();
  const order: string[] = [];
  const done: string[] = [];
  launch(async (r) => {
    try {
      return await r.wait(native.begin);
    } finally {
      await wait(20);
      order.push("ancienne nettoyée");
    }
  }, () => done.push("ancienne"), () => {});
  await wait(5);
  launch(async () => {
    order.push("nouvelle commencée");
    return "ok";
  }, (t) => done.push(t), () => {});
  await wait(20);
  assert.deepEqual(order, []);
  native.finish();
  await wait(60);
  assert.deepEqual(order, ["ancienne nettoyée", "nouvelle commencée"]);
  assert.deepEqual(done, ["ok"]);
});

test("vingt mesures lancées puis arrêtées à la suite : une seule à la fois, seule la dernière répond", async () => {
  let inside = 0;
  let most = 0;
  const done: string[] = [];
  const body = (name: string) => async (r: Run) => {
    most = Math.max(most, ++inside);
    try {
      await r.pause(15);
      return name;
    } finally {
      await wait(2);
      inside--;
    }
  };
  for (let i = 0; i < 20; i++) {
    launch(body(String(i)), (t) => done.push(t), () => {});
    await wait(i % 4);
  }
  await wait(80);
  assert.equal(most, 1);
  assert.equal(inside, 0);
  assert.deepEqual(done, ["19"]);
});

test("arrêt immédiat : le corps ne commence pas", async () => {
  let began = false;
  const run = launch(async () => {
    began = true;
    return "";
  }, () => assert.fail(), () => {});
  run.stop();
  await settle();
  await wait(5);
  assert.equal(began, false);
});

test("animation arrêtée : interrompue une fois, et une panne du composant est rendue comme un échec", async () => {
  let cancelled = 0;
  const done: string[] = [];
  const run = launch((r) => r.until<string>(() => () => void cancelled++), (t) => done.push(t), () => {});
  await wait(5);
  run.fail("tracé refusé");
  run.stop();
  await wait(10);
  assert.equal(cancelled, 1);
  assert.deepEqual(done, ["échec : tracé refusé"]);
});

const session = (name: string, rows: string[], damaged = 0) => ({ name, size: 500, damaged, rows, about: damaged ? `${name}, empreinte abc` : "" });

test("groupes, essai interrompu et fichier abîmé", () => {
  const sessions = [
    session("audit-0001.txt", ["LOuverture 1", "DDix minutes", "LMinute 1"], 40),
    session("audit-0002.txt", ["LOuverture 2", "DPhrase", "LPhrase : 25", "D", "R", "Laprès"]),
  ];
  assert.equal(unfinished(sessions[0]), "Dix minutes");
  assert.equal(unfinished(sessions[1]), "");
  assert.equal(unfinished(undefined), "");
  const [first, second] = groups(sessions);
  assert.deepEqual(second, ["après"]);
  assert.deepEqual(first!.filter((l) => !l.startsWith("JOURNAL")), ["Ouverture 1", "Minute 1", "Ouverture 2", "Phrase : 25"]);
  assert.match(first![2]!, /JOURNAL ABÎMÉ : 40 octets illisibles sur 500 ; 3 lignes récupérées ; fichier gardé tel quel/);
});

test("ancien journal : lu s'il est entier, sinon ses résultats sont récupérés à chaque point de coupure", () => {
  const lines = ["Ouverture 1", "Phrase : « 25,3 » images", "2 000 caractères : 12,6"];
  const whole = JSON.stringify({ opening: 1, doing: "", lines });
  assert.deepEqual(oldLines(whole, ""), lines);
  assert.deepEqual(oldLines(JSON.stringify(lines), ""), lines);
  for (let i = 1; i < whole.length; i++) {
    const saved = oldLines(whole.slice(0, i), "audit.json");
    assert.match(saved[0]!, /JOURNAL ABÎMÉ, gardé tel quel : audit.json/);
    // Tout ce qui précède la coupure est rendu.
    assert.equal(saved.slice(1).join("").replaceAll('"', ""), whole.slice(0, i).replaceAll('","', "").replaceAll('"', ""));
  }
  assert.match(oldLines("\0".repeat(50), "que des zéros")[0]!, /que des zéros/);
});

test("partage : aucune partie trop longue, aucun texte perdu", () => {
  const lines = ["a".repeat(10), "b".repeat(250), "c", "", "d".repeat(99)];
  const cut = parts(lines, 100);
  assert.ok(cut.every((p) => p.length <= 100));
  assert.equal(cut.join("").replaceAll("\n", ""), lines.join(""));
  assert.deepEqual(parts(["un", "deux"]), ["un\ndeux"]);
});
