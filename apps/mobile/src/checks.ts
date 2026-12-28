/* Contrôles communs à Node, à Hermes et aux téléphones. Chacun rend des nombres ou un texte, comparés à expected.json. */
import { analyze, canonicalize, compose, decodeLegacyWaves, deserialize, encodeCompact, encodeLegacyWaves, normalize, rms, sample, sampleRange, serialize, transform } from "@masterservices/sinusengine/core";
import { animateLayer, clockAt, combinedPose, poseAt, trackAt, transition } from "@masterservices/sinusengine/motion";
import { arc, decodeShape, deformShape, ellipse, encodeShape, exactShape, flatten, layerLines, layersToSvg, limitHarmonics, polygon, shapeBounds, strain, transformShape } from "@masterservices/sinusengine/shape";
import type { Polyline } from "@masterservices/sinusengine/shape";
import { GlyphOutlines, layoutText, layoutToSvg, STYLES } from "@masterservices/sinusengine/typography";
import type { SinusFont } from "@masterservices/sinusengine/typography";

export type Fonts = { readonly literata: SinusFont; readonly inter: SinusFont };
export type Value = string | readonly number[];
export type Results = Record<string, Value>;

/** Nombre de points, puis quelques points répartis. */
const digest = (lines: readonly Polyline[]): number[] => {
  const all = lines.flat();
  return [lines.length, all.length, ...Array.from({ length: 12 }, (_, i) => all[Math.floor((i * all.length) / 12)]!).flat()];
};
const refused = (action: () => unknown): string => {
  try {
    action();
    return "accepté";
  } catch (error) {
    return error instanceof RangeError ? "refusé" : String(error);
  }
};

const signal = { waves: [{ frequency: 2, amplitude: 1, phase: 0.4 }, { frequency: 3.3, amplitude: 0.5, phase: 1 }], offset: 0.1 };
const harmonic = { waves: [{ frequency: 1, amplitude: 1, phase: 0.3 }, { frequency: 3, amplitude: 0.2, phase: 2 }] };
const hull = { ...arc([0, 0], 110, 58, 0, Math.PI), closed: true };
const bend = { x: [], y: [{ frequency: [0.02, 0.004] as const, amplitude: 4, phase: 0.5 }] };
const TEXT = "Où ça ? « L’œuf » e\u0301 affluent.\nfin";

const CHECKS: Record<string, (fonts: Fonts) => Value> = {
  "core : calcul": () => [sample(signal, 0.3), ...sampleRange(signal, { step: 0.01, count: 40 }), rms(signal)],
  "core : opérations": () => [sample(compose([signal, harmonic]), 0.2), sample(normalize(signal), 0.2), sample(canonicalize(signal), 0.2), sample(transform(signal, { gain: 2, timeScale: 3 }), 0.2)],
  "core : analyse": () => {
    const found = analyze(sampleRange(harmonic, { step: 1 / 32, count: 32 }));
    return [0, 0.1, 0.37, 0.8].map((t) => sample(found, t));
  },
  "core : format Precision": () => {
    const bytes = serialize({ ...signal, metadata: { titre: "été" } });
    const back = deserialize(bytes);
    return `${bytes.length} octets, version ${bytes[3]}, ${JSON.stringify(back.metadata)}, ${JSON.stringify(back.waves) === JSON.stringify(signal.waves) ? "identique" : "différent"}`;
  },
  "core : format Compact": () => {
    const { bytes, mode, maxError } = encodeCompact(harmonic);
    const back = deserialize(bytes);
    return `${bytes.length} octets, ${mode}, ${Math.abs(sample(back, 0.2) - sample(harmonic, 0.2)) <= maxError ? "erreur tenue" : "erreur dépassée"}`;
  },
  "core : format d'origine": () => {
    const { bytes } = encodeLegacyWaves({ waves: [{ frequency: 3 / (2 * Math.PI), amplitude: 0.5, phase: 1 }] });
    return [...bytes, sample(decodeLegacyWaves(bytes), 0.4)];
  },
  "core : données abîmées": () => refused(() => deserialize(serialize(signal).slice(0, -3))),
  "shape : contours": () => [...digest(flatten(exactShape([hull]), { tolerance: 0.1 })), ...digest(flatten(ellipse([5, 5], 40, 20), { tolerance: 0.1 }))],
  "shape : transformation": () => {
    const box = shapeBounds(transformShape(ellipse([0, 0], 10), [2, 0, 0.5, 1, 3, 4]), 0.001)!;
    return [box.minX, box.minY, box.maxX, box.maxY];
  },
  "shape : déformation": () => [strain(bend), ...digest(deformShape(exactShape([hull]), bend, { tolerance: 0.1 }))],
  "shape : format": () => {
    const bytes = encodeShape([hull]);
    return [bytes.length, ...digest(flatten(decodeShape(bytes), { tolerance: 0.1 }))];
  },
  "shape : SVG": () => layersToSvg([{ shape: exactShape([polygon([[0, 0], [100, 0], [50, 80]])]), fill: "red" }], { tolerance: 0.1 }),
  "motion : poses": () => {
    const spin = { x: 3, rotation: { waves: [], slope: 1 }, scaleX: 2, pivot: [1, 2] as const };
    return [...poseAt(spin, 0.7).transform, ...combinedPose([spin, { y: signal }], 0.7).transform];
  },
  "motion : horloges": () => [clockAt({ duration: 2, mode: "loop" }, 5.5), clockAt({ duration: 2, mode: "alternate" }, 3.5), trackAt(transition(10, 20, 2), 0.5)],
  "motion : onde qui avance": () => {
    const wave = { deformation: { x: [], y: [{ frequency: [0.02, 0] as const, amplitude: 4, phase: 0, rate: 0.5 }] } };
    return digest(layerLines(animateLayer({ shape: ellipse([0, 0], 50) }, [wave, { rotation: 0.3 }], 1.3), { tolerance: 0.1 }));
  },
  "typography : Literata": ({ literata }) => describe(literata),
  "typography : Inter": ({ inter }) => describe(inter),
  "typography : styles": ({ literata }) =>
    Object.values(STYLES).flatMap((style) => digest(new GlyphOutlines(literata, style).get(literata.find(103)!, 1))),
  "typography : ligatures": ({ literata, inter }) =>
    [literata, inter].flatMap((font) => [true, false].map((ligatures) => layoutText(font, "affiner", { size: 20, style: STYLES.reading, ligatures }).lines[0]!.glyphs.length)),
  "typography : une onde limitée": () => refused(() => new GlyphOutlines({} as SinusFont, { ...STYLES.natural, undulation: { amplitude: 1, frequency: 1, phase: 0 } })),
};

function describe(font: SinusFont): string {
  const layout = layoutText(font, TEXT, { size: 20, width: 120, style: STYLES.natural, ligatures: true });
  const missing = font.missing("aé漢").join("");
  const drawn = layoutToSvg(layout, new GlyphOutlines(font, STYLES.natural)).length > 5000 ? "dessiné" : "vide";
  const legal = /SIL Open Font License/i.test(font.metrics.license) ? "licence jointe" : "licence absente";
  return `${font.metrics.name}, ${layout.lines.map((l) => l.glyphs.length).join("/")}, absent : ${missing}, ${drawn}, ${legal}`;
}

export function runChecks(fonts: Fonts): Results {
  const results: Results = {};
  for (const [name, run] of Object.entries(CHECKS)) {
    try {
      results[name] = run(fonts);
    } catch (error) {
      results[name] = `échec : ${error}`;
    }
  }
  return results;
}

/** Les sinus de deux appareils peuvent différer au dernier chiffre : on accepte un milliardième. */
export function same(a: Value | undefined, b: Value | undefined): boolean {
  if (typeof a === "string" || typeof b === "string" || !a || !b) return a !== undefined && a === b;
  return a.length === b.length && a.every((v, i) => Math.abs(v - b[i]!) <= 1e-9 * Math.max(1, Math.abs(b[i]!)));
}

export const failures = (results: Results, expected: Results): string[] =>
  [...new Set([...Object.keys(expected), ...Object.keys(results)])].filter((name) => !same(results[name], expected[name]));
