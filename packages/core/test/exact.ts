import { TAU } from "../src/index.ts";
import type { SinusSignal } from "../src/index.ts";

/** Un nombre flottant est exactement mantisse · 2^exposant. */
function exact(value: number): { mantissa: bigint; exponent: number } {
  let exponent = 0;
  while (!Number.isInteger(value)) {
    value *= 2;
    exponent--;
  }
  return { mantissa: BigInt(value), exponent };
}

/** Partie fractionnaire de a · b, sans l'arrondi du produit. */
export function exactTurn(a: number, b: number): number {
  const [x, y] = [exact(a), exact(b)];
  const bits = BigInt(-(x.exponent + y.exponent));
  const product = x.mantissa * y.mantissa;
  const fraction = product & ((1n << bits) - 1n);
  const shift = bits > 60n ? bits - 60n : 0n;
  return Number(fraction >> shift) / 2 ** Number(bits - shift);
}

/** Référence : phases exactes, somme compensée (Neumaier). */
export function reference(signal: SinusSignal, t: number): number {
  let sum = signal.offset ?? 0;
  let lost = 0;
  for (const w of signal.waves) {
    const v = w.amplitude * Math.sin(TAU * exactTurn(w.frequency, t) + w.phase);
    const next = sum + v;
    lost += Math.abs(sum) >= Math.abs(v) ? sum - next + v : v - next + sum;
    sum = next;
  }
  return sum + lost;
}
