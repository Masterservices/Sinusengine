import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PixelRatio, Platform, Share, Text } from "react-native";
import { GlyphOutlines, layoutText, STYLES } from "@masterservices/sinusengine/typography";
import { failures, runChecks } from "./checks";
import type { Fonts, Results } from "./checks";
import expected from "./expected.json";
import { frameTimes } from "./frameTimes";
import { animation, differences, METHODS, methodsFor, SCENE_NAMES } from "./methods";
import type { Method, SceneName } from "./methods";
import { checkNative, nativeProblem, reportFailure, startTimes, stopTimes } from "./nativeDrawing";
import { openSource, Picture } from "./Picture";
import type { Display, Shown } from "./Picture";
import { Button, INK, Note, Title } from "./ui";
import { Viewer } from "./Viewer";

const SECONDS = 4;
const WARM = 500;
const now = () => performance.now();
const number = (v: number) => v.toFixed(1).replace(".", ",");
const ms = (v: number) => `${number(v)} ms`;
const at = (list: readonly number[], part: number) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] ?? 0;
const middle = (list: readonly number[]) => at(list, 0.5);

/** Ce qu'on mesure à la fois : le calcul sans rien afficher, l'animation complète, ou des images déjà prêtes. */
type Kind = "calcul" | "animation" | "affichage";
type Step = { readonly scene: SceneName; readonly method: Method; readonly display: Display; readonly kind: Kind };
type Measured = { readonly rate: number; readonly text: string };
/** « affichage » : ancien et nouvel affichage, deux fois, dans un sens puis dans l'autre. « calculs » : les optimisations du calcul, une par une. */
type Plan = "affichage" | "calculs";

const steps = (plan: Plan): Step[] =>
  SCENE_NAMES.flatMap((scene) => {
    if (plan === "affichage") {
      return (["ancien", "nouveau", "nouveau", "ancien"] as const).flatMap((display) =>
        (["calcul", "animation", "affichage"] as const).map((kind): Step => ({ scene, method: "après", display, kind })));
    }
    return [
      ...methodsFor(scene).flatMap((method) => (["calcul", "animation"] as const).map((kind): Step => ({ scene, method, display: "ancien", kind }))),
      { scene, method: "après", display: "ancien", kind: "affichage" },
    ];
  });

type Memory = { js_totalAllocatedBytes: number; js_numGCs: number; js_gcTime: number };
const memory = (): Memory | null => {
  const stats = (globalThis as { HermesInternal?: { getInstrumentedStats?: () => Memory } }).HermesInternal?.getInstrumentedStats?.();
  return typeof stats?.js_totalAllocatedBytes === "number" ? stats : null;
};

/** Mémoire créée entre deux relevés, par image, dans Hermes et dans Java. */
function memoryLine(before: readonly [Memory | null, number[]], after: readonly [Memory | null, number[]], frames: number): string {
  const kb = (bytes: number) => `${Math.round(bytes / frames / 1024)} Ko`;
  const [[js0, java0], [js1, java1]] = [before, after];
  const js = js0 && js1 ? `, mémoire Hermes ${kb(js1.js_totalAllocatedBytes - js0.js_totalAllocatedBytes)} par image, nettoyages ${js1.js_numGCs - js0.js_numGCs} (${ms((js1.js_gcTime - js0.js_gcTime) * 1000)})` : "";
  const java = java1.length ? `, mémoire Java ${kb(java1[0]! - java0[0]!)} par image, nettoyages ${java1[1]! - java0[1]!} (${ms(java1[2]! - java0[2]!)})` : "";
  return js + java;
}

/** Le calcul seul : 40 images aux mêmes instants pour toutes les méthodes, une par rafraîchissement, sans affichage. */
function compute(step: Step, fonts: Fonts, done: (m: Measured) => void): () => void {
  const source = step.display === "nouveau" ? openSource(step.scene, step.method, step.display, fonts) : null;
  const frames = source?.native ? { points: (t: number) => void source.native!.params(t), paths: () => {} } : animation(step.scene, step.method, fonts);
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
    done({ rate: 0, text: source?.native ? `paramètres de l’onde ${ms(middle(points!))}${used}` : `points ${ms(middle(points!))}, tracés ${ms(middle(paths!))}${used}` });
  });
  return () => {
    cancelAnimationFrame(id);
    source?.native?.release();
  };
}

/** Durées du système Android. « Préparation » : ancien affichage, lecture du texte ; nouvel affichage, calcul des points et du tracé. */
function screenTimes(frames: readonly number[][]): string {
  if (frames.length === 0) return "";
  const field = (...columns: number[]) => ms(middle(frames.map((f) => columns.reduce((sum, c) => sum + f[c]!, 0))));
  return `, écran : ${Math.round(frames.length / SECONDS)} images affichées par seconde, préparation ${field(0)}, mise en place ${field(1)}, dessin ${field(2)}, attente ${field(7, 8)}, envoi à l’écran ${field(3, 4, 5)}, total ${field(6)} (95 % sous ${ms(at(frames.map((f) => f[6]!), 0.95))})`;
}

function Run({ step, fonts, onDone }: { step: Step; fonts: Fonts; onDone: (m: Measured) => void }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const sent = useRef(0);
  const updates = useRef<number[]>([]);
  const fail = useRef((_: string) => {});
  useLayoutEffect(() => {
    if (sent.current) updates.current.push(now() - sent.current);
  }, [shown]);
  useEffect(() => {
    const impossible = () => done.current({ rate: 0, text: `échec, ancienne méthode à utiliser : ${nativeProblem()}` });
    if (step.display === "nouveau" && nativeProblem()) {
      const id = setTimeout(impossible, 0);
      return () => clearTimeout(id);
    }
    if (step.kind === "calcul") return compute(step, fonts, (m) => done.current(m));
    const source = openSource(step.scene, step.method, step.display, fonts);
    const { native } = source;
    // Images prêtes d'avance : il ne reste que l'affichage.
    const ready = step.kind === "affichage" ? Array.from({ length: 30 }, (_, i) => source.at(i / 60)) : null;
    const [intervals, work]: number[][] = [[], []];
    const start = now();
    let last = start;
    let count = 0;
    let before: [Memory | null, number[]] | null = null;
    let id = requestAnimationFrame(function next() {
      const time = now();
      // La première demi-seconde sert à la mise en route.
      if (before) intervals!.push(time - last);
      last = time;
      const picture = ready ? ready[count++ % ready.length]! : source.at((time - start) / 1000);
      if (before) work!.push(now() - time);
      else if (time - start > WARM) {
        updates.current = [];
        before = [memory(), frameTimes?.memory() ?? []];
        frameTimes?.start();
        startTimes();
      }
      sent.current = now();
      setShown(picture);
      if (time - start < WARM + SECONDS * 1000) return void (id = requestAnimationFrame(next));
      const inside = stopTimes();
      const screen = screenTimes(frameTimes?.stop() ?? []);
      const used = memoryLine(before!, [memory(), frameTimes?.memory() ?? []], intervals!.length);
      const rate = Math.round((intervals!.length * 1000) / intervals!.reduce((a, b) => a + b, 0));
      const verdict = rate >= 55 ? "fluide" : rate >= 40 ? "moyen" : "saccadé";
      const late = Math.round((100 * intervals!.filter((v) => v > 25).length) / intervals!.length);
      const spent = ready ? "" : `, calcul JavaScript ${ms(middle(work!))} (95 % sous ${ms(at(work!, 0.95))})`;
      const component = native ? `, composant : calcul ${ms(middle(inside[0]!))}, tracé ${ms(middle(inside[1]!))}, dessin ${ms(middle(inside[2]!))}` : "";
      const once = native ? `, une seule fois : préparation ${ms(native.prepared)}, envoi de ${Math.round(native.bytes / 1024)} Ko en ${ms(native.sent)}` : "";
      done.current({ rate, text: `${verdict}, ${rate} images par seconde${spent}, mise à jour de React ${ms(middle(updates.current))}, ${late} % d’images à plus de 25 ms${component}${screen}${used}${once}` });
    });
    const stop = () => {
      cancelAnimationFrame(id);
      frameTimes?.stop();
      stopTimes();
    };
    fail.current = (message) => {
      stop();
      reportFailure(message);
      impossible();
    };
    return () => {
      stop();
      native?.release();
    };
  }, [step, fonts]);
  return <Picture shown={shown} label={`Mesure : ${step.scene}`} onFailure={(message) => fail.current(message)} />;
}

const system = (): string => {
  const engine = "HermesInternal" in globalThis ? "Hermes" : "autre moteur JavaScript";
  const version = Platform.OS === "web" ? "navigateur" : Platform.OS === "android" ? `${Platform.constants.Brand} ${Platform.constants.Model}, Android ${Platform.constants.Release}` : `iOS ${Platform.Version}`;
  return `${version}, ${engine}, ${__DEV__ ? "mode développement (plus lent)" : "mode normal"}, densité ${PixelRatio.get()}, démo ${process.env.EXPO_PUBLIC_COMMIT ?? "sans numéro"}`;
};

const KINDS = { calcul: "calcul seul", animation: "animation", affichage: "affichage seul, images prêtes d’avance" } as const;
const title = (plan: Plan, { scene, method, display, kind }: Step) => `${scene}, ${plan === "affichage" ? `${display === "ancien" ? "ancien" : "nouvel"} affichage` : METHODS[method]}, ${KINDS[kind]}`;
/** Une mesure sur deux part de la fin : un téléphone qui chauffe ne doit pas toujours pénaliser la même méthode. */
let runs = 0;

/** `results` vit dans App : changer de page n'efface pas la dernière mesure terminée. */
export function Speed({ fonts, auto, rescue, results: saved, onResults }: { fonts: Fonts; auto: boolean; rescue: boolean; results: readonly string[]; onResults: (lines: string[]) => void }) {
  const [plan, setPlan] = useState<readonly Step[] | null>(null);
  const [kind, setKind] = useState<Plan>("affichage");
  const [measured, setMeasured] = useState<readonly Measured[]>([]);
  const [intro, setIntro] = useState<readonly string[]>([]);
  useEffect(() => {
    frameTimes?.keepAwake(plan !== null);
    return () => frameTimes?.keepAwake(false);
  }, [plan]);

  const start = (chosen: Plan) => {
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
    const list = steps(chosen);
    const same = checkNative(fonts);
    setIntro([
      system(),
      failed.length ? `Contrôles : ${failed.length} différence(s) sur ${count} : ${failed.join(", ")}` : `Contrôles : ${count} sur ${count} identiques à l’ordinateur`,
      changed.length ? `Tracés : différences avec la version d’avant : ${changed.join(" ; ")}` : "Tracés : toutes les méthodes dessinent exactement comme la version d’avant",
      same,
      `Mise en page de 2 000 caractères : ${ms(b - a)} ; premiers tracés : ${ms(c - b)}`,
      `Mesure ${chosen === "affichage" ? "des deux affichages" : "des calculs"}, ordre ${reversed ? "inversé" : "normal"}`,
    ]);
    setMeasured([]);
    setKind(chosen);
    setPlan(reversed ? list.reverse() : list);
  };
  const next = (m: Measured) => {
    const all = [...measured, m];
    setMeasured(all);
    if (all.length < plan!.length) return;
    const rates = (scene: SceneName, wanted: Partial<Step>) =>
      plan!.flatMap((s, i) => (s.scene === scene && Object.entries({ kind: "animation", ...wanted }).every(([k, v]) => s[k as keyof Step] === v) ? [all[i]!.rate || "échec"] : [])).join(" puis ");
    const lines = [
      ...intro,
      ...SCENE_NAMES.map((s) => kind === "affichage"
        ? `${s}, images par seconde : ancien affichage ${rates(s, { display: "ancien" })}, nouvel affichage ${rates(s, { display: "nouveau" })}`
        : `${s}, images par seconde : ${rates(s, { method: "avant" })} avant, ${rates(s, { method: "après" })} après`),
      ...plan!.map((s, i) => `${title(kind, s)} : ${all[i]!.text}`),
    ];
    setPlan(null);
    onResults(lines);
    // Lu dans le journal par l'essai automatique. Une ligne du journal Android est limitée à 4 000 caractères.
    for (const line of lines) console.log(`SINUS_LIGNE ${line}`);
    console.log("SINUS_RESULTATS");
  };
  useEffect(() => {
    if (auto && saved.length === 0) start("affichage");
    // Au premier affichage seulement.
  }, []);
  const step = plan?.[measured.length];

  return (
    <>
      {!plan && <Viewer fonts={fonts} start={rescue ? "Nouvel affichage" : "Ancien affichage"} />}
      <Title>Contrôles et fluidité</Title>
      <Note>Mesure les mêmes scènes dans les mêmes conditions. Ne touchez pas l’écran pendant la mesure.</Note>
      {plan ? <Button label={`Mesure ${measured.length + 1} sur ${plan.length}…`} disabled onPress={() => {}} /> : (
        <>
          <Button label="Comparer les deux affichages (2 min)" onPress={() => start("affichage")} />
          <Button label="Mesurer les calculs (2 min)" onPress={() => start("calculs")} />
        </>
      )}
      {step && <Text style={{ fontSize: 15, color: INK }}>{title(kind, step)}</Text>}
      {step && <Run key={measured.length} step={step} fonts={fonts} onDone={next} />}
      {!plan && saved.length > 0 && <Button label="Partager les résultats" onPress={() => void Share.share({ message: ["Démo Sinus", ...saved].join("\n") }).catch(() => {})} />}
      {!plan && saved.map((line, i) => <Text key={i} selectable style={{ fontSize: 15, lineHeight: 22, color: INK }}>{line}</Text>)}
      <Note>« Calcul seul » n’affiche rien : le cadre reste vide. « Affichage seul » redonne des images déjà prêtes : des tracés pour l’ancien affichage, les nombres de l’onde pour le nouveau, qui calcule lui-même les points.</Note>
      <Note>Expérience en cours : l’ondulation de chaque lettre d’une phrase n’est pas encore validée sur téléphone. Fiez-vous aussi à vos yeux.</Note>
    </>
  );
}
