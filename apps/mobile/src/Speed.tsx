import { useEffect, useMemo, useRef, useState } from "react";
import { PixelRatio, Platform, Share, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { layerLines, polylinesToPathData } from "@masterservices/sinusengine/shape";
import { GlyphOutlines, layoutText, STYLES } from "@masterservices/sinusengine/typography";
import { failures, runChecks } from "./checks";
import type { Fonts, Results } from "./checks";
import expected from "./expected.json";
import { scene } from "./generated/scene";
import { Button, INK, Note, Title } from "./ui";

const SECONDS = 4;
const now = () => performance.now();
const ms = (v: number) => `${v.toFixed(1).replace(".", ",")} ms`;
const TESTS = ["Scène du bateau", "Mot qui ondule", "Phrase qui ondule"] as const;

type Frame = { readonly d: string; readonly fill: string };

/** Le travail d'une image : calcul des contours, puis texte des tracés. L'affichage n'est pas compris. */
function makeFrame(test: number, fonts: Fonts): (t: number) => Frame[] {
  if (test === 0) {
    return (t) => scene(t).map((layer) => ({ d: polylinesToPathData(layerLines(layer, { tolerance: 0.5 })), fill: layer.fill ?? "none" }));
  }
  const layout = layoutText(fonts.literata, test === 1 ? "Soleil" : "Le soleil se lève sur la mer, et la mer lui répond doucement.", { size: 60, width: 780, style: STYLES.natural });
  const outlines = new GlyphOutlines(fonts.literata, STYLES.natural);
  return (t) => {
    const moved = outlines.withPhase(t * 3);
    const lines = layout.lines.flatMap((line) => line.glyphs.flatMap((g) => moved.get(g.glyph, g.start, 0.0015).map((l) => l.map((p) => [p[0] * 60 + g.x, p[1] * 60 + line.y] as const))));
    return [{ d: polylinesToPathData(lines), fill: INK }];
  };
}

function summary(intervals: number[], work: number[]): string {
  const sorted = (list: number[]) => [...list].sort((a, b) => a - b);
  const at = (list: number[], part: number) => sorted(list)[Math.min(list.length - 1, Math.floor(list.length * part))]!;
  const total = intervals.reduce((a, b) => a + b, 0);
  const late = intervals.filter((v) => v > 25).length;
  const rate = Math.round((intervals.length * 1000) / total);
  const verdict = rate >= 55 ? "fluide" : rate >= 40 ? "moyen" : "saccadé";
  return `${verdict}, ${rate} images par seconde, calcul ${ms(at(work, 0.5))} (95 % sous ${ms(at(work, 0.95))}), ${Math.round((100 * late) / intervals.length)} % d’images à plus de 25 ms`;
}

function Run({ test, fonts, onDone }: { test: number; fonts: Fonts; onDone: (line: string) => void }) {
  const frame = useMemo(() => makeFrame(test, fonts), [test, fonts]);
  const [paths, setPaths] = useState<Frame[]>([]);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    const [intervals, work]: number[][] = [[], []];
    const start = now();
    let last = start;
    let id = requestAnimationFrame(function step() {
      const at = now();
      // La première demi-seconde sert à la mise en route.
      if (at - start > 500) intervals!.push(at - last);
      last = at;
      const next = frame((at - start) / 1000);
      if (at - start > 500) work!.push(now() - at);
      setPaths(next);
      if (at - start < 500 + SECONDS * 1000) id = requestAnimationFrame(step);
      else done.current(`${TESTS[test]} : ${summary(intervals!, work!)}`);
    });
    return () => cancelAnimationFrame(id);
  }, [frame, test]);
  return (
    <View style={{ width: "100%", aspectRatio: 800 / 450, backgroundColor: "#fff", borderRadius: 12, overflow: "hidden" }}>
      <Svg width="100%" height="100%" viewBox="0 0 800 450">{paths.map((p, i) => <Path key={i} d={p.d} fill={p.fill} />)}</Svg>
    </View>
  );
}

const system = (): string => {
  const engine = "HermesInternal" in globalThis ? "Hermes" : "autre moteur JavaScript";
  const version = Platform.OS === "web" ? "navigateur" : Platform.OS === "android" ? `${Platform.constants.Brand} ${Platform.constants.Model}, Android ${Platform.constants.Release}` : `iOS ${Platform.Version}`;
  return `${version}, ${engine}, ${__DEV__ ? "mode développement (plus lent)" : "mode normal"}, densité ${PixelRatio.get()}, démo ${process.env.EXPO_PUBLIC_COMMIT ?? "sans numéro"}`;
};

/** `results` vit dans App : changer de page n'efface pas la dernière mesure terminée. */
export function Speed({ fonts, auto, results: saved, onResults }: { fonts: Fonts; auto: boolean; results: readonly string[]; onResults: (lines: string[]) => void }) {
  const [step, setStep] = useState<number | null>(null);
  const [current, setCurrent] = useState<string[]>([]);
  const lines = step === null ? saved : current;

  const start = () => {
    const results = runChecks(fonts);
    const failed = failures(results, expected as unknown as Results);
    const count = Object.keys(expected).length;
    const text = "Le soleil se lève sur la mer. ".repeat(67);
    const a = now();
    const layout = layoutText(fonts.literata, text, { size: 18, width: 340, style: STYLES.reading });
    const b = now();
    const outlines = new GlyphOutlines(fonts.literata, STYLES.reading);
    for (const line of layout.lines) for (const g of line.glyphs) outlines.get(g.glyph, 0, 0.0015);
    setCurrent([
      system(),
      failed.length ? `Contrôles : ${failed.length} différence(s) sur ${count} : ${failed.join(", ")}` : `Contrôles : ${count} sur ${count} identiques à l’ordinateur`,
      `Mise en page de 2 000 caractères : ${ms(b - a)} ; premiers tracés : ${ms(now() - b)}`,
    ]);
    setStep(0);
  };
  const next = (line: string) => {
    const all = [...current, line];
    setCurrent(all);
    if (step! + 1 < TESTS.length) return setStep(step! + 1);
    setStep(null);
    onResults(all);
    // Lu dans le journal par l'essai automatique sur simulateur.
    console.log(`SINUS_RESULTATS ${all.join(" | ")}`);
  };
  useEffect(() => {
    if (auto && saved.length === 0) start();
    // Au premier affichage seulement.
  }, []);
  const finished = step === null && lines.length > 0;

  return (
    <>
      <Title>Contrôles et fluidité</Title>
      <Note>Compare les calculs de cet appareil à ceux d’un ordinateur, puis mesure trois animations pendant {SECONDS} secondes chacune. Ne touchez pas l’écran pendant la mesure.</Note>
      <Button label={step === null ? "Mesurer" : `Mesure ${step + 1} sur ${TESTS.length}…`} disabled={step !== null} onPress={start} />
      {step !== null && <Run key={step} test={step} fonts={fonts} onDone={next} />}
      {lines.map((line) => <Text key={line} selectable style={{ fontSize: 15, lineHeight: 22, color: INK }}>{line}</Text>)}
      {finished && <Button label="Partager les résultats" onPress={() => void Share.share({ message: ["Démo Sinus", ...lines].join("\n") }).catch(() => {})} />}
      <Note>« Images par seconde » compte les images préparées par le code. Une saccade de l’affichage lui-même peut lui échapper : fiez-vous aussi à vos yeux.</Note>
      <Note>Point à l’étude : faire onduler chaque lettre d’une phrase demande beaucoup de calcul. Cette animation n’est pas encore validée sur téléphone.</Note>
    </>
  );
}
