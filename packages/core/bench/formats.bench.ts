/* `npm run bench:formats` : pertes et tailles, format de 3 octets face à Compact ; stabilité numérique. */
import { bound, deserialize, decodeLegacyWaves, encodeCompact, encodeLegacyWaves, sample, sampleRange, serialize, TAU, transform } from "../src/index.ts";
import type { SinusSignal } from "../src/index.ts";
import { reference } from "../test/exact.ts";
import { random, randomSignal } from "../test/helpers.ts";

const next = random(70);
const SIGNALS = 200;
const row = (...cells: (string | number)[]) => console.log(`| ${cells.join(" | ")} |`);
const percent = (v: number) => `${(100 * v).toFixed(2)} %`;
const median = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1]!;
const worst = (a: SinusSignal, b: SinusSignal, duration: number) => {
  const range = { step: duration / 999, count: 1000 };
  const [x, y] = [sampleRange(a, range), sampleRange(b, range)];
  return x.reduce((m, v, i) => Math.max(m, Math.abs(v - y[i]!)), 0) / bound(a);
};

console.log(`Fréquences entières, ${SIGNALS} signaux par ligne. Erreurs en part de la somme des amplitudes ; tailles moyennes, en-tête compris.\n`);
row("Ondes", "Erreur observée, médiane (3 octets)", "Erreur observée, pire (3 octets)", "Octets (3 octets)", "Octets (Compact, même garantie)", "Octets (Precision 64)");
row("---:", "---:", "---:", "---:", "---:", "---:");
for (const count of [4, 16, 64]) {
  const errors: number[] = [];
  const sizes = [0, 0, 0];
  for (let i = 0; i < SIGNALS; i++) {
    const signal = transform(randomSignal(next, count, true), { timeScale: 1 / TAU, gain: 0.2 });
    const { bytes, maxError } = encodeLegacyWaves(signal);
    errors.push(worst(signal, decodeLegacyWaves(bytes), TAU));
    const turns = transform(signal, { timeScale: TAU });
    const harmonic = { ...turns, waves: turns.waves.map((w) => ({ ...w, frequency: Math.round(w.frequency) })) };
    [bytes, encodeCompact(harmonic, { tolerance: maxError, mode: "harmonic" }).bytes, serialize(signal)].forEach((b, k) => { sizes[k]! += b.length / SIGNALS; });
  }
  row(count, percent(median(errors)), percent(Math.max(...errors)), ...sizes.map((s) => s.toFixed(0)));
}

console.log("\nFréquences réelles, 16 ondes : fréquence arrondie à l'entier, comme l'exige le format de 3 octets, face à Compact avec une tolérance de 1 %.\n");
row("Durée (unités de t)", "Erreur médiane (arrondi)", "Erreur médiane (Compact)", "Octets (Compact)");
row("---:", "---:", "---:", "---:");
for (const duration of [0.1, 1, 10]) {
  const [rounded, compact]: [number[], number[]] = [[], []];
  let size = 0;
  for (let i = 0; i < SIGNALS; i++) {
    const signal = transform(randomSignal(next, 16), { timeScale: 1 / TAU, gain: 0.2 });
    const nearest = { ...signal, waves: signal.waves.map((w) => ({ ...w, frequency: Math.round(w.frequency * TAU) / TAU })) };
    rounded.push(worst(signal, decodeLegacyWaves(encodeLegacyWaves(nearest).bytes), duration));
    const { bytes } = encodeCompact(signal, { tolerance: bound(signal) / 100, duration });
    compact.push(worst(signal, deserialize(bytes), duration));
    size += bytes.length / SIGNALS;
  }
  row(duration, percent(median(rounded)), percent(median(compact)), size.toFixed(0));
}

console.log("\nStabilité : pire erreur de `sample` face à un calcul de phase exact, 500 signaux d'une onde, fréquences jusqu'à 40.\n");
row("Durée jusqu'à", "Erreur / amplitude");
row("---:", "---:");
for (const scale of [1, 1e3, 1e6, 1e9]) {
  let error = 0;
  for (let i = 0; i < 500; i++) {
    const signal = { waves: randomSignal(next, 1).waves };
    const t = next() * scale;
    error = Math.max(error, Math.abs(sample(signal, t) - reference(signal, t)) / bound(signal));
  }
  row(scale.toLocaleString("fr"), error.toExponential(1));
}
