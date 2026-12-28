import { ByteReader, ByteWriter } from "./bytes.ts";
import { decodeMetadata, encodeMetadata } from "./metadata.ts";
import type { Metadata } from "./metadata.ts";
import { bound, canonicalize } from "./operations.ts";
import { assertFinite, TAU } from "./signal.ts";
import type { SinusSignal, SinusWave } from "./signal.ts";

/*
 * En-tête commun : "SNS", version, type.
 *   Precision : largeur des flottants, nombre d'ondes, offset, puis (f, a, p) par onde.
 *               La version 2 ajoute un nombre de blocs, puis pour chacun : numéro, longueur, contenu.
 *   Compact   : drapeaux, bits par champ, nombre d'ondes, offset, plus grande amplitude, fréquence de référence,
 *               puis les rangs d'harmoniques (mode harmonique) et les champs de bits.
 */
const MAGIC = [0x53, 0x4e, 0x53] as const;
/** Version la plus récente que ce code sait lire. */
export const FORMAT_VERSION = 2;
/** Un bloc de numéro impair est indispensable : un lecteur qui ne le connaît pas doit refuser. Pair : il l'ignore. */
const METADATA_BLOCK = 2;
const PRECISION = 1;
const COMPACT = 2;
const FREE = 1;
const SQUARE = 2;

const MIN_BITS = 4;
const MAX_BITS = 32;

export interface PrecisionOptions {
  /** 64 bits (par défaut) : aller-retour exact, bit pour bit. */
  readonly bits?: 32 | 64;
}

/**
 * Format Precision : garde les paramètres d'origine, dans leur ordre, et les métadonnées.
 * Sans métadonnées, les octets sont ceux de la version 1, que tous les lecteurs comprennent.
 */
export function serialize(signal: SinusSignal, options: PrecisionOptions = {}): Uint8Array {
  const { bits = 64 } = options;
  if (bits !== 32 && bits !== 64) throw new RangeError("bits doit valoir 32 ou 64");
  assertFinite(signal);
  if (bits === 32) {
    assertFinite({
      offset: Math.fround(signal.offset ?? 0),
      waves: signal.waves.map((w) => ({
        frequency: Math.fround(w.frequency),
        amplitude: Math.fround(w.amplitude),
        phase: Math.fround(w.phase),
      })),
    });
  }
  const { metadata } = signal;
  const out = header(PRECISION, metadata === undefined ? 1 : 2);
  out.u8(bits);
  out.varuint(signal.waves.length);
  out.float(signal.offset ?? 0, bits);
  for (const w of signal.waves) {
    out.float(w.frequency, bits);
    out.float(w.amplitude, bits);
    out.float(w.phase, bits);
  }
  if (metadata !== undefined) {
    const block = encodeMetadata(metadata);
    out.varuint(1);
    out.varuint(METADATA_BLOCK);
    out.varuint(block.length);
    out.bytes(block);
  }
  return out.finish();
}

export interface CompactOptions {
  /**
   * Erreur maximale admise, dans l'unité du signal. Le plus petit réglage qui la respecte est choisi.
   * Par défaut : un millième de `bound(signal)`.
   */
  readonly tolerance?: number;
  /**
   * L'erreur est garantie pour |t| ≤ duration (1 par défaut).
   * Sans effet en mode harmonique, où elle l'est pour tout t.
   */
  readonly duration?: number;
  /** "harmonic" exige des fréquences multiples d'une même base ; "auto" l'utilise dès que possible. */
  readonly mode?: "auto" | "harmonic" | "free";
}

export interface CompactResult {
  readonly bytes: Uint8Array;
  readonly mode: "harmonic" | "free";
  /** Plafond garanti de l'écart avec l'original, pour les t couverts par `duration`. */
  readonly maxError: number;
}

export interface Layout {
  readonly free: boolean;
  readonly square: boolean;
  readonly bits: number;
  readonly frequencyBits: number;
  readonly peak: number;
  /** Base des harmoniques, ou plus haute fréquence en mode libre. */
  readonly reference: number;
}

const levels = (bits: number): number => 2 ** bits - 1;

const dequantizeAmplitude = (q: number, l: Layout): number => {
  const part = q / levels(l.bits);
  return l.peak * (l.square ? part * part : part);
};
const dequantizePhase = (q: number, l: Layout): number => (q / 2 ** l.bits) * TAU;
const dequantizeFrequency = (q: number, l: Layout): number => (q / levels(l.frequencyBits)) * l.reference;

export const quantizeAmplitude = (a: number, l: Layout): number => {
  const part = Math.min(1, a / l.peak);
  return Math.round((l.square ? Math.sqrt(part) : part) * levels(l.bits));
};
export const quantizePhase = (p: number, l: Layout): number => Math.round((p / TAU) * 2 ** l.bits) % 2 ** l.bits;
const quantizeFrequency = (f: number, l: Layout): number => Math.round((f / l.reference) * levels(l.frequencyBits));

/** Écart maximal causé par la quantification de cette onde pour |t| ≤ duration. */
export function waveError(w: SinusWave, l: Layout, duration: number): number {
  const amplitude = dequantizeAmplitude(quantizeAmplitude(w.amplitude, l), l);
  const turn = Math.abs(w.phase - dequantizePhase(quantizePhase(w.phase, l), l));
  const phase = Math.min(turn, TAU - turn);
  const frequency = l.free ? Math.abs(w.frequency - dequantizeFrequency(quantizeFrequency(w.frequency, l), l)) : 0;
  const angle = Math.min(Math.PI, phase + TAU * frequency * duration);
  // Longueur de la corde entre deux vecteurs tournants d'amplitudes différentes et décalés de `angle`.
  return Math.hypot(w.amplitude - amplitude, 2 * Math.sqrt(w.amplitude * amplitude) * Math.sin(angle / 2));
}

/** Plus grande base dont toutes les fréquences sont des multiples entiers exacts, parmi 1 et la plus basse. */
function findBase(waves: readonly SinusWave[]): number | null {
  for (const base of [waves[0]?.frequency ?? 1, 1]) {
    if (waves.every((w) => isHarmonic(w.frequency, base))) return base;
  }
  return null;
}

function isHarmonic(frequency: number, base: number): boolean {
  const rank = Math.round(frequency / base);
  return rank <= 0xffffffff && rank * base === frequency;
}

/** Format Compact : quantifie le signal, mis sous forme canonique, sans dépasser l'erreur demandée. Les métadonnées sont laissées de côté. */
export function encodeCompact(signal: SinusSignal, options: CompactOptions = {}): CompactResult {
  assertFinite(signal);
  const total = bound(signal);
  if (!Number.isFinite(total)) throw new RangeError("signal trop grand pour le format Compact");
  const { tolerance = total / 1000, duration = 1, mode = "auto" } = options;
  if (!(tolerance >= 0)) throw new RangeError("tolerance doit être un nombre positif ou nul");
  if (!(duration >= 0) || !Number.isFinite(duration)) throw new RangeError("duration doit être un nombre fini, positif ou nul");
  const { waves, offset = 0 } = canonicalize(signal);
  const base = mode === "free" ? null : findBase(waves);
  if (mode === "harmonic" && base === null) {
    throw new RangeError("les fréquences ne sont pas des multiples d'une même base : utilise le mode libre");
  }
  const free = base === null;
  const peak = waves.reduce((max, w) => Math.max(max, w.amplitude), 0);
  const reference = base ?? waves.at(-1)?.frequency ?? 1;
  // Marge pour les arrondis en virgule flottante de la forme canonique et du décodage.
  const rounding = total * 1e-12;

  let best: { layout: Layout; error: number; size: number } | null = null;
  for (const square of [false, true]) {
    for (let bits = MIN_BITS; bits <= MAX_BITS; bits++) {
      for (let frequencyBits = free ? MIN_BITS : 0; frequencyBits <= (free ? MAX_BITS : 0); frequencyBits++) {
        const size = 2 * bits + frequencyBits;
        if (best && size >= best.size) break;
        const layout: Layout = { free, square, bits, frequencyBits, peak, reference };
        const error = waves.reduce((sum, w) => sum + waveError(w, layout, duration), rounding);
        if (error <= tolerance || total === 0) best = { layout, error, size };
      }
    }
  }
  if (!best) throw new RangeError("tolérance trop fine pour le format Compact : utilise le format Precision");

  const { layout, error } = best;
  const kept = waves.filter((w) => quantizeAmplitude(w.amplitude, layout) > 0);
  const out = header(COMPACT, 1);
  out.u8((free ? FREE : 0) | (layout.square ? SQUARE : 0));
  out.u8(layout.bits);
  if (free) out.u8(layout.frequencyBits);
  out.varuint(kept.length);
  out.float(offset, 64);
  out.float(peak, 64);
  out.float(reference, 64);
  if (!free) {
    let previous = 0;
    for (const w of kept) {
      const rank = Math.round(w.frequency / reference);
      out.varuint(rank - previous);
      previous = rank;
    }
  }
  for (const w of kept) {
    if (free) out.bits(quantizeFrequency(w.frequency, layout), layout.frequencyBits);
    out.bits(quantizeAmplitude(w.amplitude, layout), layout.bits);
    out.bits(quantizePhase(w.phase, layout), layout.bits);
  }
  return { bytes: out.finish(), mode: free ? "free" : "harmonic", maxError: error };
}

/** Lit un signal Precision ou Compact. Des données abîmées lèvent une RangeError. */
export function deserialize(data: Uint8Array): SinusSignal {
  const input = new ByteReader(data);
  for (const byte of MAGIC) if (input.u8() !== byte) throw new RangeError("ce ne sont pas des données Sinus");
  const version = input.u8();
  if (version < 1 || version > FORMAT_VERSION) throw new RangeError(`version ${version} du format Sinus non prise en charge`);
  const kind = input.u8();
  if (kind !== PRECISION && kind !== COMPACT) throw new RangeError(`type ${kind} inconnu`);
  if (kind === COMPACT && version !== 1) throw new RangeError(`version ${version} du format Compact non prise en charge`);
  const signal = kind === PRECISION ? readPrecision(input, version) : readCompact(input);
  if (input.remaining > 0) throw new RangeError("octets en trop après les données Sinus");
  assertFinite(signal);
  return signal;
}

function readPrecision(input: ByteReader, version: number): SinusSignal {
  const bits = input.u8();
  if (bits !== 32 && bits !== 64) throw new RangeError("largeur de flottant inconnue");
  const count = readCount(input, 3 * bits);
  const offset = input.float(bits);
  const waves = Array.from({ length: count }, () => ({
    frequency: input.float(bits),
    amplitude: input.float(bits),
    phase: input.float(bits),
  }));
  const metadata = version >= 2 ? readBlocks(input) : undefined;
  return metadata === undefined ? { waves, offset } : { waves, offset, metadata };
}

function readBlocks(input: ByteReader): Metadata | undefined {
  let metadata: Metadata | undefined;
  for (let left = input.varuint(); left > 0; left--) {
    const id = input.varuint();
    const content = input.bytes(input.varuint());
    if (id === METADATA_BLOCK) {
      if (metadata) throw new RangeError("métadonnées en double");
      metadata = decodeMetadata(content);
    } else if (id % 2 === 1) {
      throw new RangeError(`bloc ${id} indispensable mais inconnu : ce fichier demande une version plus récente`);
    }
  }
  return metadata;
}

function readCompact(input: ByteReader): SinusSignal {
  const flags = input.u8();
  if (flags & ~(FREE | SQUARE)) throw new RangeError("drapeaux inconnus");
  const free = (flags & FREE) !== 0;
  const bits = readBits(input);
  const frequencyBits = free ? readBits(input) : 0;
  const count = readCount(input, 2 * bits + frequencyBits);
  const offset = input.float(64);
  const peak = input.float(64);
  const reference = input.float(64);
  const layout: Layout = { free, square: (flags & SQUARE) !== 0, bits, frequencyBits, peak, reference };
  const ranks: number[] = [];
  if (!free) for (let i = 0, rank = 0; i < count; i++) ranks.push((rank += input.varuint()));
  const waves = Array.from({ length: count }, (_, i) => ({
    frequency: free ? dequantizeFrequency(input.bits(frequencyBits), layout) : ranks[i]! * reference,
    amplitude: dequantizeAmplitude(input.bits(bits), layout),
    phase: dequantizePhase(input.bits(bits), layout),
  }));
  return { waves, offset };
}

function readBits(input: ByteReader): number {
  const bits = input.u8();
  if (bits < MIN_BITS || bits > MAX_BITS) throw new RangeError("nombre de bits hors limites");
  return bits;
}

/** Refuse un nombre d'ondes impossible avant d'allouer quoi que ce soit. */
function readCount(input: ByteReader, bitsPerWave: number): number {
  const count = input.varuint();
  if (count * bitsPerWave > input.remaining * 8) throw new RangeError("données Sinus tronquées");
  return count;
}

function header(kind: number, version: number): ByteWriter {
  const out = new ByteWriter();
  for (const byte of [...MAGIC, version, kind]) out.u8(byte);
  return out;
}
