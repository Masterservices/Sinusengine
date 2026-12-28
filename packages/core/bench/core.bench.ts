import { analyze, bound, deserialize, encodeCompact, sample, sampleRange, serialize } from "../src/index.ts";
import { random, randomSignal } from "../test/helpers.ts";

/** Durée médiane d'un appel, en millisecondes. */
function time(run: () => unknown): number {
  for (let i = 0; i < 20; i++) run();
  const times: number[] = [];
  for (let i = 0; i < 40; i++) {
    const start = performance.now();
    run();
    times.push(performance.now() - start);
  }
  return times.sort((a, b) => a - b)[20]!;
}
const row = (...cells: (string | number)[]) => console.log(`| ${cells.join(" | ")} |`);

const next = random(1);
const N = 32;
const COUNT = 4096;
const free = randomSignal(next, N);
const harmonic = randomSignal(next, N, true);
const range = { step: 1 / COUNT, count: COUNT };
const samples = sampleRange(harmonic, { step: 1 / 256, count: 256 });
const precision = serialize(harmonic);
const compact = encodeCompact(harmonic).bytes;

console.log(`Node ${process.version}, ${process.platform} ${process.arch}\n`);
row("Opération", "Durée médiane (ms)", "Millions d'ondes/s");
row("---", "---:", "---:");
const speed = (ms: number) => ((N * COUNT) / ms / 1000).toFixed(0);
const one = time(() => { let s = 0; for (let i = 0; i < COUNT; i++) s += sample(free, i / COUNT); return s; });
const many = time(() => sampleRange(free, range));
row(`sample, ${COUNT} instants × ${N} ondes`, one.toFixed(3), speed(one));
row(`sampleRange, même travail`, many.toFixed(3), speed(many));
row("analyze, 256 échantillons, 128 harmoniques", time(() => analyze(samples)).toFixed(3), "");
row(`serialize, ${N} ondes`, time(() => serialize(harmonic)).toFixed(4), "");
row("deserialize Precision", time(() => deserialize(precision)).toFixed(4), "");
row("encodeCompact harmonique", time(() => encodeCompact(harmonic)).toFixed(3), "");
row("encodeCompact libre", time(() => encodeCompact(free)).toFixed(3), "");
row("deserialize Compact", time(() => deserialize(compact)).toFixed(4), "");

console.log(`\nTaille pour ${N} ondes, en-tête compris\n`);
row("Format", "Erreur garantie / bound", "Octets", "Octets/onde");
row("---", "---:", "---:", "---:");
const size = (name: string, error: string, bytes: number) => row(name, error, bytes, (bytes / N).toFixed(1));
size("Precision 64", "0", precision.length);
size("Precision 32", "arrondi float32", serialize(harmonic, { bits: 32 }).length);
for (const part of [1e-2, 1e-3, 1e-4]) {
  for (const [name, signal, duration] of [["harmonique", harmonic, 1], ["libre sur ±1", free, 1], ["libre sur ±10", free, 10]] as const) {
    const r = encodeCompact(signal, { tolerance: bound(signal) * part, duration });
    size(`Compact ${name}, tolérance ${part}`, (r.maxError / bound(signal)).toExponential(1), r.bytes.length);
  }
}
