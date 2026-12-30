/*
 * node tools/check-export.ts <copie.zip> [relevé.txt] : bilan d'une copie faite par « Enregistrer une copie ». Lecture seule.
 * Empreintes, fichiers illisibles, nombre de résultats. Avec un relevé déjà partagé : ses lignes sont-elles dans la copie ?
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { crc32 } from "node:zlib";

const [zip, told] = process.argv.slice(2);
if (!zip) throw new Error("usage : check-export.ts <copie.zip> [relevé.txt]");
const run = (...args: string[]) => execFileSync("unzip", args, { maxBuffer: 1e9 });
const sha = (data: Buffer) => createHash("sha256").update(data).digest("hex");
console.log(`Copie : ${readFileSync(zip).length} octets, SHA-256 ${sha(readFileSync(zip))}`);
run("-tqq", zip);

const names = run("-Z1", zip).toString().trim().split("\n");
const files = new Map(names.map((n) => [n, run("-p", zip, n.replace(/[[\]*?]/g, "\\$&"))]));
let wrong = 0;
const check = (good: boolean, text: string) => {
  if (!good) wrong++;
  console.log(`${good ? "conforme" : "ANOMALIE"} : ${text}`);
};
const sums = (name: string) => (files.get(name)?.toString() ?? "").split("\n").filter(Boolean).map((l) => [l.slice(0, 64), l.slice(66)] as const);

const listed = sums("EMPREINTES.txt");
check(listed.length === names.length - 1 && listed.every(([s, n]) => files.has(n) && sha(files.get(n)!) === s), `${listed.length} fichiers contre EMPREINTES.txt`);
const copies = sums("sauvegardes/SHA256SUMS");
check(copies.length > 0 && copies.every(([s, n]) => files.has(`sauvegardes/${n}`) && sha(files.get(`sauvegardes/${n}`)!) === s), `${copies.length} sauvegardes contre leur empreinte d'origine`);

/** Une ligne de résultat, et non un début, une fin ou une note du témoin. */
const result = (line: string) => / : /.test(line) && !/^(Mesure «|Fin :|Témoin|Ouverture|Fermeture|INTERROMPU|JOURNAL|journal|Brut|\d\d[:/])/.test(line);
let results = 0;
const found: string[] = [];
const damaged: string[] = [];
for (const [name, data] of files) {
  const base = name.replace(/^sauvegardes\/[\d-]+?-(?=[a-z])/, "");
  const copy = name.startsWith("sauvegardes/");
  if (base.endsWith(".json")) {
    let lines: string[] = [];
    let state = "lisible";
    try {
      const value = JSON.parse(data.toString()) as { lines?: string[]; records?: { state: string; lines: string[] }[] } | string[];
      lines = Array.isArray(value) ? value : (value.lines ?? value.records?.flatMap((r) => r.lines) ?? []);
    } catch (e) {
      state = `ILLISIBLE, gardé tel quel (${String(e).slice(0, 80)}, ${data.filter((b) => !b).length} octets nuls)`;
      damaged.push(name);
      // Le texte encore présent, sans rien reconstituer.
      lines = data.toString().replaceAll("\0", "").split('","');
    }
    const n = lines.filter(result).length;
    if (!copy) results += n;
    found.push(...lines);
    console.log(`${name} : ${data.length} octets, ${state}, ${lines.length} lignes dont ${n} résultats et ${lines.filter((l) => l.startsWith("Brut")).length} séries brutes`);
    if (copy) check(files.get(base)?.equals(data) ?? false, `${name} identique à l'original ${base}`);
  } else if (/^journal\//.test(name)) {
    let [good, bad] = [0, 0];
    for (let from = 0; from < data.length;) {
      const end = data.indexOf(10, from);
      const line = data.subarray(from, end < 0 ? data.length : end);
      if (end >= 0 && line.subarray(0, 9).toString("latin1") === `${crc32(line.subarray(9)).toString(16).padStart(8, "0")} `) {
        good++;
        console.log(`  ${line.subarray(9).toString().slice(0, 400)}`);
      } else bad += line.length;
      from = end < 0 ? data.length : end + 1;
    }
    if (bad) damaged.push(name);
    console.log(`${name} : ${good} lignes intactes, ${bad} octets illisibles`);
  } else console.log(`${name} : ${data.length} octets, ${data.toString().split("\n").length - 1} lignes`);
}
if (told) {
  const wanted = readFileSync(told, "utf8").split("Témoin complet :")[0]!.split("\n").slice(1).filter(Boolean);
  const all = found.join("\n");
  const missing = wanted.filter((l) => !all.includes(l));
  check(missing.length === 0, `${wanted.length - missing.length} lignes sur ${wanted.length} du relevé déjà partagé sont dans la copie`);
  missing.forEach((l) => console.log(`  absente : ${l.slice(0, 160)}`));
}
console.log(`BILAN : ${names.length - 1} fichiers, ${damaged.length} illisibles${damaged.length ? ` (${damaged.join(", ")})` : ""}, ${results} résultats dans les anciens journaux, ${wrong} anomalies`);
process.exitCode = wrong ? 1 : 0;
