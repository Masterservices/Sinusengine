import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { PixelRatio, Platform, Share, Text } from "react-native";
import { GlyphOutlines, layoutText, STYLES } from "@masterservices/sinusengine/typography";
import { failures, runChecks } from "./checks";
import type { Fonts, Results } from "./checks";
import expected from "./expected.json";
import { frameTimes } from "./frameTimes";
import type { Taken } from "./frameTimes";
import { animation, differences, image, METHODS, methodsFor, SCENE_NAMES } from "./methods";
import type { Animation, AnyScene, Frame, Method, SceneName } from "./methods";
import { checkNative, loadNative, nativeProblem, pixels, reportFailure, startTimes, stopTimes } from "./nativeDrawing";
import { Picture } from "./Picture";
import type { Shown } from "./Picture";
import { play } from "./player";
import type { Player, Ready } from "./player";
import { Button, INK, Note, Title } from "./ui";
import { Viewer } from "./Viewer";

const WARM = 500;
export const now = () => performance.now();
const number = (v: number) => v.toFixed(1).replace(".", ",");
export const ms = (v: number) => `${number(v)} ms`;
export const at = (list: readonly number[], part: number) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * part))] ?? 0;
export const middle = (list: readonly number[]) => at(list, 0.5);
const column = (rows: readonly number[][], ...columns: number[]) => ms(middle(rows.map((row) => columns.reduce((sum, c) => sum + row[c]!, 0))));

const KINDS = {
  calcul: "calcul seul",
  animation: "animation",
  affichage: "affichage seul, images prêtes",
  gêné: "affichage seul, avec un calcul inutile à côté",
  témoin: "un triangle, par le même trajet",
  pixels: "comparaison des pixels, A contre B, sur ce téléphone",
} as const;
export type Kind = keyof typeof KINDS;
export interface Step {
  readonly scene: AnyScene | "Témoin";
  readonly method: Method;
  readonly kind: Kind;
  /** Niveau 1 du diagnostic : calcul en avance. */
  readonly ahead: boolean;
  /** Phase 3 : composant Android. */
  readonly native: boolean;
  readonly seconds: number;
}
export type Measured = { readonly rate: number; readonly slowest?: number; readonly text: string };

/** Chaque mesure répond à une seule question. */
const PLANS = {
  étapes: "1. Mesurer chaque étape (2 min)",
  natif: "3. Comparer le composant natif (2 min)",
  avance: "2. Comparer le calcul en avance (1 min)",
  calculs: "Comparer les calculs déjà optimisés (2 min)",
} as const;
type Plan = keyof typeof PLANS;

function steps(plan: Plan): Step[] {
  const step = (scene: Step["scene"], kind: Kind, method: Method = "après", ahead = false, native = false): Step => ({ scene, kind, method, ahead, native, seconds: plan === "natif" ? 6 : 4 });
  if (plan === "calculs") {
    return SCENE_NAMES.flatMap((scene) => [...methodsFor(scene).flatMap((m) => [step(scene, "calcul", m), step(scene, "animation", m)]), step(scene, "affichage")]);
  }
  if (plan === "natif") {
    return SCENE_NAMES.flatMap((scene) => {
      const modes = [step(scene, "animation"), step(scene, "animation", "après", false, true), step(scene, "affichage")];
      return [step(scene, "pixels"), ...modes, ...[...modes].reverse()];
    });
  }
  if (plan === "avance") {
    return SCENE_NAMES.flatMap((scene) => [false, true, true, false].map((ahead) => step(scene, "animation", "après", ahead)));
  }
  // Deux passages, le second dans l'autre sens : un téléphone qui chauffe ou ralentit se verra.
  const once = [step("Témoin", "témoin"), ...SCENE_NAMES.flatMap((scene) => (["affichage", "gêné", "animation"] as const).map((kind) => step(scene, kind)))];
  return [...once, ...[...once].reverse()];
}
const title = (plan: Plan, { scene, method, kind, ahead, native }: Step) =>
  plan === "natif" && kind !== "pixels" ? `${scene}, ${native ? "B, composant natif" : kind === "animation" ? "A, méthode actuelle" : "C, affichage seul"}` :
  [scene, ...(plan === "calculs" && kind !== "affichage" ? [METHODS[method]] : plan === "avance" ? [ahead ? "calcul en avance" : "méthode actuelle"] : []), KINDS[kind]].join(", ");

export type Memory = { js_totalAllocatedBytes: number; js_allocatedBytes: number; js_numGCs: number; js_gcTime: number };
export const memory = (): Memory | null => {
  const stats = (globalThis as { HermesInternal?: { getInstrumentedStats?: () => Memory } }).HermesInternal?.getInstrumentedStats?.();
  return typeof stats?.js_totalAllocatedBytes === "number" ? stats : null;
};

/** Mémoire créée entre deux relevés, par image, dans Hermes et dans Java. */
type Reading = readonly [js: Memory | null, java: number[]];
const reading = (): Reading => [memory(), frameTimes?.memory() ?? []];
function memoryText([js0, java0]: Reading, [js1, java1]: Reading, images: number): string {
  const kb = (bytes: number) => `${Math.round(bytes / images / 1024)} Ko par image`;
  const parts = [];
  if (js0 && js1) parts.push(`mémoire Hermes ${kb(js1.js_totalAllocatedBytes - js0.js_totalAllocatedBytes)}, nettoyages ${js1.js_numGCs - js0.js_numGCs} (${ms((js1.js_gcTime - js0.js_gcTime) * 1000)})`);
  if (java1.length) {
    const [bytes, count, time, blocking, blocked] = java1.map((v, i) => v - java0[i]!) as [number, number, number, number, number];
    parts.push(`mémoire Java ${kb(bytes)}, nettoyages ${count} (${ms(time)}), dont bloquants ${blocking} (${ms(blocked)})`);
  }
  return parts.map((p) => ` ; ${p}`).join("");
}

/** Le calcul seul : 40 images aux mêmes instants pour toutes les méthodes, une par rafraîchissement, sans affichage. */
function compute(frames: Animation, done: (m: Measured) => void): () => void {
  const [points, paths]: number[][] = [[], []];
  let i = -5;
  let before: Reading | null = null;
  let id = requestAnimationFrame(function next() {
    if (i === 0) before = reading();
    const a = now();
    frames.points((i + 5) / 10);
    const b = now();
    frames.paths();
    if (i >= 0) {
      points!.push(b - a);
      paths!.push(now() - b);
    }
    if (++i < 40) return void (id = requestAnimationFrame(next));
    done({ rate: 0, text: `points ${ms(middle(points!))}, écriture du texte ${ms(middle(paths!))}${memoryText(before!, reading(), 40)}` });
  });
  return () => cancelAnimationFrame(id);
}

/** Voir src/frameTimes.ts pour l'ordre des colonnes, et docs/reports/M7_RENDERING_PHASES_REPORT.md pour leurs limites. */
function androidText({ frames, mounts, samples, drawings }: Taken, seconds: number, native: number[][] | null): string {
  const parts: string[] = [];
  if (mounts.length) {
    const convert = ms(middle(mounts.map((m) => m[0]! - m[2]! - m[3]!)));
    parts.push(`application par React Native ${column(mounts, 0)} (95 % sous ${ms(at(mounts.map((m) => m[0]!), 0.95))}), dont processeur ${column(mounts, 1)}, ${native ? "" : `texte vers Java et divers ${convert}, lecture du texte ${column(mounts, 2)}, objets ${column(mounts, 3)}, `}après une attente de ${column(mounts, 4)}`);
  }
  if (native) parts.push(`composant : calcul ${ms(middle(native[0]!))}, construction du tracé ${ms(middle(native[1]!))}, dessin ${ms(middle(native[2]!))} (95 % sous ${ms(at(native[2]!, 0.95))})`);
  if (drawings.length) parts.push(`dessin de react-native-svg ${ms(middle(drawings))}`);
  if (frames.length) {
    const gpu = frames[0]![9]! < 0 ? "" : `, carte graphique ${column(frames, 9)}`;
    parts.push(`Android : ${Math.round(frames.length / seconds)} images affichées par seconde, attente ${column(frames, 0, 1)}, préparation ${column(frames, 2)}, mise en place ${column(frames, 3)}, dessin ${column(frames, 4)}, synchronisation ${column(frames, 5)}, ordres ${column(frames, 6)}, échange ${column(frames, 7)}${gpu}, total ${column(frames, 8)} (95 % sous ${ms(at(frames.map((f) => f[8]!), 0.95))})`);
  }
  if (samples.length) {
    const fast = Math.max(...samples.flatMap((s) => [s[2]!, s[5]!]));
    const thread = (from: number) => {
      const known = samples.filter((s) => s[from + 1]! >= 1);
      return known.length ? `${Math.round(middle(known.map((s) => s[from + 1]!)))} MHz, cœurs rapides ${Math.round((100 * known.filter((s) => s[from + 2] === fast).length) / known.length)} %` : "illisible";
    };
    parts.push(`processeur : fil d’affichage ${thread(0)} ; fil JavaScript ${thread(3)}`);
  }
  return parts.map((p) => ` ; ${p}`).join("");
}

/** Régularité : images de la seconde la plus lente, plus longue attente, part des attentes au-dessous de 30 images par seconde. */
export function steadiness(times: readonly number[]): { slowest: number; text: string } {
  const waits = times.slice(1).map((t, i) => t - times[i]!);
  const whole = Math.floor((times[times.length - 1]! - times[0]!) / 1000);
  const seconds = Array.from({ length: whole }, (_, s) => times.filter((t) => t - times[0]! >= s * 1000 && t - times[0]! < (s + 1) * 1000).length);
  // Un texte très long peut ne donner qu'une image en plusieurs secondes.
  if (!waits.length || !seconds.length) return { slowest: 0, text: " ; régularité : trop peu d’images pour la mesurer" };
  const slowest = Math.min(...seconds);
  // Un rafraîchissement dure environ 16,7 ms : deux font 33,3 ms, trois 50 ms.
  return { slowest, text: ` ; régularité : ${slowest} images dans la seconde la plus lente, plus longue attente ${ms(Math.max(...waits))}, ${Math.round((100 * waits.filter((w) => w > 40).length) / waits.length)} % d’attentes de trois rafraîchissements ou plus` };
}

/** Le même trajet avec presque aucune donnée : le coût fixe de React Native, de l'image et de l'écran. */
const triangle = (i: number): Frame[] => [{ d: `M${100 + i} 100L${300 + i} 100L${200 + i} 300Z`, fill: INK }];

const label = (scene: Step["scene"]) => `Mesure : ${scene}`;

/** La méthode actuelle puis le composant, aux mêmes instants : les pixels que ce téléphone dessine vraiment. */
function comparePixels(scene: AnyScene, fonts: Fonts, show: (shown: Shown) => void, done: (m: Measured) => void): () => void {
  let stopped = false;
  const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));
  // L'image demandée peut tarder à paraître : on réessaie, puis on abandonne.
  const read = async (native: boolean) => {
    for (let i = 0; ; i++) {
      await wait(400);
      try {
        return await pixels(label(scene), native);
      } catch (e) {
        if (i === 15) throw e;
      }
    }
  };
  const run = async (): Promise<string> => {
    const native = loadNative(scene, fonts);
    if (!native) return `non faite : ${nativeProblem()}`;
    try {
      const old = animation(scene, "après", fonts);
      let [wrong, total] = [0, 0];
      const times = [0, 0.7, 2.3];
      for (const t of times) {
        show(image(old, t));
        await read(false);
        show({ source: native.id, params: native.params(t) });
        const [different, count, drawn] = await read(true) as [number, number, number];
        if (drawn === 0) throw new Error("image vide");
        wrong += different;
        total += count;
      }
      return `${wrong} pixel(s) différent(s) sur ${total}, à ${times.length} instants`;
    } finally {
      native.release();
    }
  };
  run().catch((e: unknown) => `échec : ${String(e)}`).then((text) => stopped || done({ rate: 0, text }));
  return () => void (stopped = true);
}

export function Run({ step, fonts, onDone }: { step: Step; fonts: Fonts; onDone: (m: Measured) => void }) {
  const [frames, setFrames] = useState<Shown>([]);
  const failed = useRef<(message: string) => void>(() => {});
  const done = useRef(onDone);
  done.current = onDone;
  const player = useRef<Player | null>(null);
  const sent = useRef(0);
  const updates = useRef<number[]>([]);
  useLayoutEffect(() => {
    if (sent.current) updates.current.push(now() - sent.current);
    player.current?.painted();
  }, [frames]);
  useEffect(() => {
    const { scene, method, kind, ahead, seconds } = step;
    if (kind === "pixels") return comparePixels(scene as AnyScene, fonts, setFrames, (m) => done.current(m));
    const native = step.native ? loadNative(scene as AnyScene, fonts) : null;
    const giveUp = (message: string) => done.current({ rate: 0, text: `échec, méthode actuelle à utiliser : ${message}` });
    if (step.native && !native) {
      const id = setTimeout(() => giveUp(nativeProblem()), 0);
      return () => clearTimeout(id);
    }
    const source = scene === "Témoin" || native ? null : animation(scene, method, fonts);
    if (kind === "calcul") return compute(source!, (m) => done.current(m));
    // Images prêtes d'avance : il ne reste que l'affichage.
    const stock = kind === "animation" ? null : Array.from({ length: 30 }, (_, i) => (source ? image(source, i / 60) : triangle(i)));
    const [intervals, points, writing, drift]: number[][] = [[], [], [], []];
    const kept: Ready<Shown>[] = [];
    const shownAt: number[] = [];
    const start = now();
    let last = start;
    let count = 0;
    let before: Reading | null = null;
    const current = play({
      ahead,
      make: (t) => {
        if (native) {
          const a = now();
          const params = native.params(t);
          if (before) points!.push(now() - a);
          return { source: native.id, params };
        }
        let made: Frame[] = [];
        if (source && kind !== "affichage") {
          const a = now();
          source.points(t);
          const b = now();
          made = source.paths();
          if (before) {
            points!.push(b - a);
            writing!.push(now() - b);
          }
        }
        return stock ? stock[count++ % stock.length]! : made;
      },
      show: (ready, time) => {
        if (before) {
          intervals!.push(time - last);
          shownAt.push(time);
          drift!.push(Math.abs(ready.t * 1000 - (time - start)));
        } else if (time - start > WARM) {
          // La première demi-seconde sert à la mise en route.
          updates.current = [];
          before = reading();
          frameTimes?.start();
          if (native) startTimes();
        }
        last = time;
        if (ahead && intervals!.length % 20 === 1 && kept.length < 5) kept.push(ready);
        sent.current = now();
        setFrames(ready.frames);
        if (time - start >= WARM + seconds * 1000 && intervals!.length) finish();
      },
    });
    player.current = current;
    const finish = () => {
      current.stop();
      const taken = frameTimes?.stop();
      const inside = native ? stopTimes() : null;
      // Ce qu'Android a réellement affiché, quand il le dit ; sinon, les images données par JavaScript.
      const vsync = taken?.frames.map((f) => f[10]!).filter((t) => t > 0) ?? [];
      const steady = steadiness(vsync.length > 1 ? vsync : shownAt);
      const used = memoryText(before!, reading(), intervals!.length);
      const rate = Math.round((intervals!.length * 1000) / intervals!.reduce((a, b) => a + b, 0));
      const verdict = rate >= 55 ? "fluide" : rate >= 40 ? "moyen" : "saccadé";
      const late = Math.round((100 * intervals!.filter((v) => v > 25).length) / intervals!.length);
      const spent = native ? ` ; paramètres calculés en JavaScript ${ms(middle(points!))}` : points!.length ? ` ; points ${ms(middle(points!))}, écriture du texte ${ms(middle(writing!))}` : "";
      // Les images montrées en avance, contre la méthode d'origine recalculée au même instant.
      const original = ahead && scene !== "Témoin" ? animation(scene, "avant", fonts) : null;
      const same = original ? kept.filter((k) => JSON.stringify(k.frames) === JSON.stringify(image(original, k.t))).length : 0;
      const checked = original ? ` ; tracés vérifiés ${same} sur ${kept.length} identiques, écart d’instant ${ms(middle(drift!))} (95 % sous ${ms(at(drift!, 0.95))})` : "";
      const once = native ? ` ; une seule fois : préparation ${ms(native.prepared)}, envoi de ${Math.round(native.bytes / 1024)} Ko en ${ms(native.sent)}` : "";
      done.current({ rate, slowest: steady.slowest, text: `${verdict}, ${rate} images par seconde, ${late} % d’images à plus de 25 ms${steady.text}${spent} ; React et ${native ? "nombres" : "texte"} vers C++ ${ms(middle(updates.current))}${taken ? androidText(taken, seconds, inside) : ""}${used}${checked}${once}` });
    };
    failed.current = (message) => {
      reportFailure(message);
      current.stop();
      giveUp(nativeProblem());
    };
    return () => {
      current.stop();
      player.current = null;
      frameTimes?.stop();
      native?.release();
    };
  }, [step, fonts]);
  return <Picture shown={frames} label={label(step.scene)} onFailure={(message) => failed.current(message)} />;
}

export const system = (): string => {
  const engine = "HermesInternal" in globalThis ? "Hermes" : "autre moteur JavaScript";
  const version = Platform.OS === "web" ? "navigateur" : Platform.OS === "android" ? `${Platform.constants.Brand} ${Platform.constants.Model}, Android ${Platform.constants.Release}` : `iOS ${Platform.Version}`;
  return `${version}, ${engine}, ${__DEV__ ? "mode développement (plus lent)" : "mode normal"}, densité ${PixelRatio.get()}, démo ${process.env.EXPO_PUBLIC_COMMIT ?? "sans numéro"}`;
};

/** État du téléphone : une différence entre le début et la fin rend la mesure suspecte. */
export const device = (): string => {
  const [rate, saving, heat] = frameTimes?.device() ?? [];
  return rate === undefined ? "sans relevés Android" : `écran ${Math.round(rate)} Hz, économie d’énergie ${saving ? "active" : "inactive"}, état thermique ${heat! < 0 ? "inconnu" : heat} (0 = normal)`;
};
/** Une mesure sur deux part de la fin : un téléphone qui chauffe ne doit pas toujours pénaliser la même méthode. */
let runs = 0;

/** `results` vit dans App : changer de page n'efface pas la dernière mesure terminée. */
export function Speed({ fonts, auto, rescue, results: saved, onResults }: { fonts: Fonts; auto: boolean; rescue: boolean; results: readonly string[]; onResults: (lines: string[]) => void }) {
  const [plan, setPlan] = useState<{ readonly name: Plan; readonly steps: readonly Step[]; readonly intro: readonly string[] } | null>(null);
  const [measured, setMeasured] = useState<readonly Measured[]>([]);
  useEffect(() => {
    frameTimes?.keepAwake(plan !== null);
    return () => frameTimes?.keepAwake(false);
  }, [plan]);

  const start = (name: Plan) => {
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
    const list = steps(name);
    setMeasured([]);
    setPlan({
      name,
      steps: reversed ? list.reverse() : list,
      intro: [
        system(),
        `Début : ${device()}`,
        failed.length ? `Contrôles : ${failed.length} différence(s) sur ${count} : ${failed.join(", ")}` : `Contrôles : ${count} sur ${count} identiques à l’ordinateur`,
        changed.length ? `Tracés : différences avec la version d’origine : ${changed.join(" ; ")}` : "Tracés : toutes les méthodes dessinent exactement comme la version d’origine",
        ...(name === "natif" ? [checkNative(fonts)] : []),
        `Mise en page de 2 000 caractères : ${ms(b - a)} ; premiers tracés : ${ms(c - b)}`,
        `Mesure « ${PLANS[name]} », ordre ${reversed ? "inversé" : "normal"}`,
      ],
    });
  };
  const next = (m: Measured) => {
    const all = [...measured, m];
    setMeasured(all);
    if (all.length < plan!.steps.length) return;
    const { name, steps: list, intro } = plan!;
    // Une ligne de synthèse par scène, dans l'ordre où les mesures ont été faites.
    const summary = SCENE_NAMES.map((scene) => {
      const groups = new Map<string, (number | string)[]>();
      list.forEach((s, i) => {
        if (s.scene !== scene || s.kind === "calcul" || s.kind === "pixels") return;
        const key = title(name, s).slice(scene.length + 2);
        groups.set(key, [...(groups.get(key) ?? []), name === "natif" ? `${all[i]!.rate} (seconde la plus lente ${all[i]!.slowest ?? 0})` : all[i]!.rate]);
      });
      return `${scene}, images par seconde : ${[...groups].map(([key, rates]) => `${key} ${rates.join(" puis ")}`).join(" ; ")}`;
    });
    const lines = [...intro, `Fin : ${device()}`, ...summary, ...list.map((s, i) => `${title(name, s)} : ${all[i]!.text}`)];
    setPlan(null);
    onResults(lines);
    // Lu dans le journal par l'essai automatique. Une ligne du journal Android est limitée à 4 000 caractères.
    for (const line of lines) console.log(`SINUS_LIGNE ${line}`);
    console.log("SINUS_RESULTATS");
  };
  useEffect(() => {
    if (auto && saved.length === 0) start("avance");
    // Au premier affichage seulement.
  }, []);
  const step = plan?.steps[measured.length];

  return (
    <>
      {!plan && <Viewer fonts={fonts} native={rescue} />}
      <Title>Contrôles et fluidité</Title>
      <Note>Mesure les mêmes scènes dans les mêmes conditions. Ne touchez pas l’écran pendant la mesure.</Note>
      {plan
        ? <Button label={`Mesure ${measured.length + 1} sur ${plan.steps.length}…`} disabled onPress={() => {}} />
        : (Object.keys(PLANS) as Plan[]).map((name) => <Button key={name} label={PLANS[name]} onPress={() => start(name)} />)}
      {plan && step && <Text style={{ fontSize: 15, color: INK }}>{title(plan.name, step)}</Text>}
      {step && <Run key={measured.length} step={step} fonts={fonts} onDone={next} />}
      {!plan && saved.length > 0 && <Button label="Partager les résultats" onPress={() => void Share.share({ message: ["Démo Sinus", ...saved].join("\n") }).catch(() => {})} />}
      {!plan && saved.map((line, i) => <Text key={i} selectable style={{ fontSize: 15, lineHeight: 22, color: INK }}>{line}</Text>)}
      <Note>Une mesure efface les résultats précédents : partagez-les avant d’en lancer une autre.</Note>
      <Note>Point à l’étude : l’ondulation de chaque lettre d’une phrase n’est pas encore validée sur téléphone. Fiez-vous aussi à vos yeux.</Note>
    </>
  );
}
