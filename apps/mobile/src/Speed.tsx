import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PixelRatio, Platform, Share, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { GlyphOutlines, layoutText, STYLES } from "@masterservices/sinusengine/typography";
import { failures, runChecks } from "./checks";
import type { Fonts, Results } from "./checks";
import expected from "./expected.json";
import { frameTimes } from "./frameTimes";
import { animation, differences, image, METHODS, methodsFor, SCENE_NAMES } from "./methods";
import type { Frame, Method, SceneName } from "./methods";
import { Button, INK, Note, Title } from "./ui";

const SECONDS = 4;
const WARM = 500;
const now = () => performance.now();
const number = (v: number) => v.toFixed(1).replace(".", ",");
const ms = (v: number) => `${number(v)} ms`;
const at = (list: readonly number[], part: number) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] ?? 0;
const middle = (list: readonly number[]) => at(list, 0.5);

/** Ce qu'on mesure à la fois : le calcul sans rien afficher, l'animation complète, ou des images déjà prêtes. */
type Step = { readonly scene: SceneName; readonly method: Method; readonly kind: "calcul" | "animation" | "affichage" };
type Measured = { readonly rate: number; readonly text: string };

const steps = (complete: boolean): Step[] =>
  SCENE_NAMES.flatMap((scene) => {
    const methods = complete ? methodsFor(scene) : (["avant", "après"] as const);
    return [
      ...methods.flatMap((method) => [{ scene, method, kind: "calcul" }, { scene, method, kind: "animation" }] as const),
      { scene, method: "après", kind: "affichage" } as const,
    ];
  });

type Memory = { js_totalAllocatedBytes: number; js_numGCs: number; js_gcTime: number };
const memory = (): Memory | null => {
  const stats = (globalThis as { HermesInternal?: { getInstrumentedStats?: () => Memory } }).HermesInternal?.getInstrumentedStats?.();
  return typeof stats?.js_totalAllocatedBytes === "number" ? stats : null;
};

/** Le calcul seul : 40 images aux mêmes instants pour toutes les méthodes, une par rafraîchissement, sans affichage. */
function compute(step: Step, fonts: Fonts, done: (m: Measured) => void): () => void {
  const frames = animation(step.scene, step.method, fonts);
  const [points, paths]: number[][] = [[], []];
  let i = -5;
  let before: Memory | null = null;
  let began = 0;
  let id = requestAnimationFrame(function next() {
    if (i === 0) [before, began] = [memory(), now()];
    const a = now();
    frames.points((i + 5) / 10);
    const b = now();
    frames.paths();
    if (i >= 0) {
      points!.push(b - a);
      paths!.push(now() - b);
    }
    if (++i < 40) return void (id = requestAnimationFrame(next));
    const after = memory();
    const total = now() - began;
    const used = before && after
      ? `, mémoire créée ${Math.round((after.js_totalAllocatedBytes - before.js_totalAllocatedBytes) / 40 / 1024)} Ko par image, nettoyages ${after.js_numGCs - before.js_numGCs} (${ms((after.js_gcTime - before.js_gcTime) * 1000)} sur ${ms(total)})`
      : "";
    done({ rate: 0, text: `points ${ms(middle(points!))}, tracés ${ms(middle(paths!))}${used}` });
  });
  return () => cancelAnimationFrame(id);
}

/** Durées du système Android : la lecture des tracés se fait dans « préparation », leur dessin dans « dessin ». */
function screenTimes(frames: readonly number[][]): string {
  if (frames.length === 0) return "";
  const field = (...columns: number[]) => ms(middle(frames.map((f) => columns.reduce((sum, c) => sum + f[c]!, 0))));
  return `, écran : ${Math.round(frames.length / SECONDS)} images affichées par seconde, préparation ${field(0)}, mise en place ${field(1)}, dessin ${field(2)}, envoi à l’écran ${field(3, 4, 5)}, total ${field(6)} (95 % sous ${ms(at(frames.map((f) => f[6]!), 0.95))})`;
}

function Run({ step, fonts, onDone }: { step: Step; fonts: Fonts; onDone: (m: Measured) => void }) {
  const [paths, setPaths] = useState<Frame[]>([]);
  const done = useRef(onDone);
  done.current = onDone;
  const sent = useRef(0);
  const updates = useRef<number[]>([]);
  useLayoutEffect(() => {
    if (sent.current) updates.current.push(now() - sent.current);
  }, [paths]);
  useEffect(() => {
    if (step.kind === "calcul") return compute(step, fonts, (m) => done.current(m));
    const frames = animation(step.scene, step.method, fonts);
    // Images prêtes d'avance : il ne reste que l'affichage.
    const ready = step.kind === "affichage" ? Array.from({ length: 30 }, (_, i) => image(frames, i / 60)) : null;
    const [intervals, work]: number[][] = [[], []];
    const start = now();
    let last = start;
    let count = 0;
    let watching = false;
    let id = requestAnimationFrame(function next() {
      const time = now();
      // La première demi-seconde sert à la mise en route.
      if (watching) intervals!.push(time - last);
      last = time;
      const paths = ready ? ready[count++ % ready.length]! : image(frames, (time - start) / 1000);
      if (watching) work!.push(now() - time);
      else if (time - start > WARM) {
        watching = true;
        updates.current = [];
        frameTimes?.start();
      }
      sent.current = now();
      setPaths(paths);
      if (time - start < WARM + SECONDS * 1000) return void (id = requestAnimationFrame(next));
      const screen = screenTimes(frameTimes?.stop() ?? []);
      const rate = Math.round((intervals!.length * 1000) / intervals!.reduce((a, b) => a + b, 0));
      const verdict = rate >= 55 ? "fluide" : rate >= 40 ? "moyen" : "saccadé";
      const late = Math.round((100 * intervals!.filter((v) => v > 25).length) / intervals!.length);
      const spent = ready ? "" : `, calcul ${ms(middle(work!))} (95 % sous ${ms(at(work!, 0.95))})`;
      done.current({ rate, text: `${verdict}, ${rate} images par seconde${spent}, mise à jour de React ${ms(middle(updates.current))}, ${late} % d’images à plus de 25 ms${screen}` });
    });
    return () => {
      cancelAnimationFrame(id);
      frameTimes?.stop();
    };
  }, [step, fonts]);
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

const KINDS = { calcul: "calcul seul", animation: "animation", affichage: "affichage seul, images prêtes d’avance" } as const;
/** Une mesure sur deux part de la fin : un téléphone qui chauffe ne doit pas toujours pénaliser la même méthode. */
let runs = 0;

/** `results` vit dans App : changer de page n'efface pas la dernière mesure terminée. */
export function Speed({ fonts, auto, results: saved, onResults }: { fonts: Fonts; auto: boolean; results: readonly string[]; onResults: (lines: string[]) => void }) {
  const [plan, setPlan] = useState<readonly Step[] | null>(null);
  const [measured, setMeasured] = useState<readonly Measured[]>([]);
  const [intro, setIntro] = useState<readonly string[]>([]);
  useEffect(() => {
    frameTimes?.keepAwake(plan !== null);
    return () => frameTimes?.keepAwake(false);
  }, [plan]);

  const start = (complete: boolean) => {
    const results = runChecks(fonts);
    const failed = failures(results, expected as unknown as Results);
    const count = Object.keys(expected).length;
    const text = "Le soleil se lève sur la mer. ".repeat(67);
    const a = now();
    const layout = layoutText(fonts.literata, text, { size: 18, width: 340, style: STYLES.reading });
    const b = now();
    const outlines = new GlyphOutlines(fonts.literata, STYLES.reading);
    for (const line of layout.lines) for (const g of line.glyphs) outlines.get(g.glyph, 0, 0.0015);
    const c = now();
    const changed = differences(fonts, [0, 0.7, 2.3]);
    const reversed = runs++ % 2 === 1;
    const list = steps(complete);
    setIntro([
      system(),
      failed.length ? `Contrôles : ${failed.length} différence(s) sur ${count} : ${failed.join(", ")}` : `Contrôles : ${count} sur ${count} identiques à l’ordinateur`,
      changed.length ? `Tracés : différences avec la version d’avant : ${changed.join(" ; ")}` : "Tracés : toutes les méthodes dessinent exactement comme la version d’avant",
      `Mise en page de 2 000 caractères : ${ms(b - a)} ; premiers tracés : ${ms(c - b)}`,
      `Mesure ${complete ? "complète" : "avant / après"}, ordre ${reversed ? "inversé" : "normal"}`,
    ]);
    setMeasured([]);
    setPlan(reversed ? list.reverse() : list);
  };
  const next = (m: Measured) => {
    const all = [...measured, m];
    setMeasured(all);
    if (all.length < plan!.length) return;
    const rate = (scene: SceneName, method: Method) => all[plan!.findIndex((s) => s.scene === scene && s.method === method && s.kind === "animation")]!.rate;
    const lines = [
      ...intro,
      ...SCENE_NAMES.map((s) => `${s} : ${rate(s, "avant")} images par seconde avant, ${rate(s, "après")} après`),
      ...plan!.map((s, i) => `${s.scene}, ${s.kind === "affichage" ? "" : `${METHODS[s.method]}, `}${KINDS[s.kind]} : ${all[i]!.text}`),
    ];
    setPlan(null);
    onResults(lines);
    // Lu dans le journal par l'essai automatique. Une ligne du journal Android est limitée à 4 000 caractères.
    for (const line of lines) console.log(`SINUS_LIGNE ${line}`);
    console.log("SINUS_RESULTATS");
  };
  useEffect(() => {
    if (auto && saved.length === 0) start(false);
    // Au premier affichage seulement.
  }, []);
  const step = plan?.[measured.length];

  return (
    <>
      <Title>Contrôles et fluidité</Title>
      <Note>Compare, sur cet appareil, l’ancienne méthode et les optimisations, avec les mêmes scènes. Ne touchez pas l’écran pendant la mesure.</Note>
      {plan ? <Button label={`Mesure ${measured.length + 1} sur ${plan.length}…`} disabled onPress={() => {}} /> : (
        <>
          <Button label="Mesurer avant / après (1 min)" onPress={() => start(false)} />
          <Button label="Mesure complète (2 min)" onPress={() => start(true)} />
        </>
      )}
      {step && <Text style={{ fontSize: 15, color: INK }}>{`${step.scene}, ${METHODS[step.method]}, ${KINDS[step.kind]}`}</Text>}
      {step && <Run key={measured.length} step={step} fonts={fonts} onDone={next} />}
      {!plan && saved.length > 0 && <Button label="Partager les résultats" onPress={() => void Share.share({ message: ["Démo Sinus", ...saved].join("\n") }).catch(() => {})} />}
      {!plan && saved.map((line, i) => <Text key={i} selectable style={{ fontSize: 15, lineHeight: 22, color: INK }}>{line}</Text>)}
      <Note>« Calcul seul » n’affiche rien : le cadre reste vide. « Affichage seul » redonne des images déjà calculées : c’est la limite de l’écran.</Note>
      <Note>Point à l’étude : l’ondulation de chaque lettre d’une phrase n’est pas encore validée sur téléphone. Fiez-vous aussi à vos yeux.</Note>
    </>
  );
}
