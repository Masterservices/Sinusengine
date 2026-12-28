/* Audit des textes longs : la référence contre trois optimisations, sans rien changer à la référence. */
import { useEffect, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { AppState, Share, StyleSheet, Text, View } from "react-native";
import type { Fonts } from "./checks";
import { frameTimes } from "./frameTimes";
import { readJournal, writeJournal } from "./journal";
import { checkLab, lab, LabView, levelOf, loadLab, VERSIONS } from "./lab";
import type { Version } from "./lab";
import { LONG_NAMES } from "./longTexts";
import type { LongName } from "./longTexts";
import { animation, image, SCENE_NAMES } from "./methods";
import type { AnyScene } from "./methods";
import { loadNative, nativeProblem, startTimes, stopTimes } from "./nativeDrawing";
import { Picture } from "./Picture";
import type { Shown } from "./Picture";
import { play } from "./player";
import type { Player } from "./player";
import { at, device, memory, middle, ms, now, steadiness, system } from "./Speed";
import { Button, Choice, INK, Note, Title } from "./ui";

const LABEL = "Audit : dessin";
const pause = (time: number) => new Promise((resolve) => setTimeout(resolve, time));
const comma = (v: number, digits = 1) => v.toFixed(digits).replace(".", ",");
const mb = (bytes: number) => `${comma(bytes / 1024 / 1024)} Mo`;
const signed = (bytes: number) => `${bytes >= 0 ? "+" : "−"}${mb(Math.abs(bytes))}`;

/** Ce qui est affiché : l'ancienne méthode ou la référence (Picture), ou une variante. */
type Seen = { readonly old: Shown } | { readonly source: number; readonly params: number[]; readonly level: number };

function Stage({ seen, onFailure }: { seen: Seen; onFailure: (message: string) => void }) {
  if ("old" in seen) return <Picture shown={seen.old} label={LABEL} onFailure={onFailure} />;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={LABEL} style={{ width: "100%", aspectRatio: 800 / 450, backgroundColor: "#fff", borderRadius: 12, overflow: "hidden" }}>
      {LabView && <LabView key={seen.level} style={StyleSheet.absoluteFill} source={seen.source} params={seen.params} level={seen.level} onFailure={(e) => onFailure(e.nativeEvent.message)} />}
    </View>
  );
}

/** Une scène prête à animer, dans une version donnée. */
function open(scene: AnyScene, version: Version, fonts: Fonts): { see(t: number): Seen; release(): void } {
  if (version === "Référence") {
    const native = loadNative(scene, fonts);
    if (!native) throw new Error(nativeProblem());
    return { see: (t) => ({ old: { source: native.id, params: native.params(t) } }), release: native.release };
  }
  const loaded = loadLab(scene, fonts);
  return { see: (t) => ({ source: loaded.id, params: loaded.params(t), level: levelOf(version) }), release: loaded.release };
}

interface Props {
  readonly fonts: Fonts;
  readonly onLine: (line: string) => void;
  readonly onDone: (line: string) => void;
}

/** L'ancienne méthode est retenue, puis la référence et les trois variantes lui sont comparées, aux mêmes instants. */
function Pixels({ fonts, scene, onDone }: Props & { scene: AnyScene }) {
  const [seen, setSeen] = useState<Seen>({ old: [] });
  useEffect(() => {
    let stopped = false;
    const read = async (kind: string, keep: boolean) => {
      for (let i = 0; ; i++) {
        await pause(200);
        try {
          return (await lab!.pixels(LABEL, kind, keep)) as [number, number, number];
        } catch (e) {
          if (i === 40 || stopped) throw e;
        }
      }
    };
    const run = async () => {
      if (!lab) throw new Error("seulement dans l’application Android");
      const old = animation(scene, "après", fonts);
      const versions = VERSIONS.map((v) => ({ v, ...open(scene, v, fonts), wrong: 0 }));
      let total = 0;
      try {
        for (const t of [0, 0.7, 2.3]) {
          setSeen({ old: image(old, t) });
          // Le dessin précédent peut encore être à l'écran : l'ancienne méthode n'annonce pas la fin de son travail.
          await pause(600);
          const [, count, drawn] = await read("SvgView", true);
          if (!drawn) throw new Error("image vide");
          total += count;
          for (const x of versions) {
            setSeen(x.see(t));
            if (x.v === "Référence") await pause(400);
            x.wrong += (await read(x.v === "Référence" ? "SinusDrawingView" : "LabView", false))[0];
            lab!.beat();
          }
        }
      } finally {
        for (const x of versions) x.release();
      }
      return `${versions.map((x) => `${x.v} ${x.wrong}`).join(", ")} pixel(s) différent(s) sur ${total}, à 3 instants`;
    };
    run().catch((e: unknown) => `échec : ${String(e)}`).then((line) => stopped || onDone(line));
    return () => void (stopped = true);
  }, []);
  return <Stage seen={seen} onFailure={(m) => onDone(`échec : ${m}`)} />;
}

/** Relevés d'une période. Les images sont celles réellement affichées par Android. */
function useful(version: Version, from: number, to: number, before: number[], mountsOnly = false): { rate: number; text: string } {
  const taken = frameTimes?.take();
  const parts = version === "Référence" ? stopTimes() : lab!.takeTimes(true);
  if (version === "Référence" && !mountsOnly) startTimes();
  const vsync = taken?.frames.map((f) => f[10]!).filter((t) => t > 0) ?? [];
  const times = version === "Référence" ? vsync : parts[4]!;
  const rate = (times.length * 1000) / (to - from);
  const list = (i: number) => parts[i] ?? [];
  const java = frameTimes?.memory() ?? [];
  const count = Math.max(1, times.length);
  const [bytes, cleanings, , blocking] = java.map((v, i) => v - before[i]!) as [number, number, number, number];
  const whole = version === "Référence" ? list(0).map((v, i) => v + (list(1)[i] ?? 0) + (list(2)[i] ?? 0)) : list(3);
  const late = version === "Référence" ? "" : `, retard ${ms(middle(list(5)))}`;
  return {
    rate,
    text: `${comma(rate)} images par seconde${steadiness(times).text} ; calcul ${ms(middle(list(0)))}, tracé ${ms(middle(list(1)))}, dessin ${ms(middle(list(2)))}, image complète ${ms(middle(whole))} (95 % sous ${ms(at(whole, 0.95))})${late} ; fil d’affichage occupé par React Native ${ms(middle(taken?.mounts.map((m) => m[0]!) ?? []))} ; mémoire Java créée ${Math.round(bytes / count / 1024)} Ko par image, nettoyages ${cleanings} dont bloquants ${blocking}`,
  };
}

const WARM = 700;
function Pace({ fonts, scene, version, onDone }: Props & { scene: AnyScene; version: Version }) {
  const [seen, setSeen] = useState<Seen>({ old: [] });
  useEffect(() => {
    let current: ReturnType<typeof open>;
    try {
      current = open(scene, version, fonts);
    } catch (e) {
      const id = setTimeout(() => onDone(`échec : ${String(e)}`), 0);
      return () => clearTimeout(id);
    }
    const start = now();
    let from = 0;
    let before: number[] = [];
    const player: Player = play<Seen>({
      ahead: false,
      make: current.see,
      show: (r, time) => {
        setSeen(r.frames);
        if (!from && time - start > WARM) {
          from = time;
          before = frameTimes?.memory() ?? [];
          frameTimes?.start();
          startTimes();
          lab?.startTimes();
        } else if (from && time - from >= 5000) {
          player.stop();
          const { text } = useful(version, from, time, before, true);
          frameTimes?.stop();
          lab?.takeTimes(false);
          lab?.beat();
          onDone(text);
        }
      },
    });
    return () => {
      player.stop();
      frameTimes?.stop();
      lab?.takeTimes(false);
      current.release();
    };
  }, []);
  return <Stage seen={seen} onFailure={(m) => onDone(`échec : ${m}`)} />;
}

const MINUTE = 60_000;
/** Animation sans arrêt. Aucune lecture lente sur le fil JavaScript, aucune attente de finaliseurs. */
function Long({ fonts, scene, version, minutes, onLine, onDone }: Props & { scene: AnyScene; version: Version; minutes: number }) {
  const [seen, setSeen] = useState<Seen>({ old: [] });
  useEffect(() => {
    let stopped = false;
    let player: Player | null = null;
    let current: ReturnType<typeof open> | null = null;
    const rates: number[] = [];
    let away = 0;
    const listener = AppState.addEventListener("change", (state) => void (state === "active" || away++));
    const kept = async () => {
      (globalThis as { gc?: () => void }).gc?.();
      lab?.clean();
      await pause(1500);
      const [java, native] = frameTimes?.heap() ?? [0, 0];
      const total = (await frameTimes?.total())?.[0] ?? 0;
      return [java!, native!, memory()?.js_allocatedBytes ?? 0, total * 1024];
    };
    const animate = (until: (time: number) => boolean) => new Promise<void>((resolve) => {
      player = play<Seen>({
        ahead: false,
        make: current!.see,
        show: (r, time) => {
          setSeen(r.frames);
          if (until(time)) {
            player!.stop();
            resolve();
          }
        },
      });
    });
    const run = async () => {
      current = open(scene, version, fonts);
      let start = now();
      await animate((time) => time - start > 5000);
      const before = await kept();
      if (stopped) return;
      let [from, beat] = [now(), 0];
      let java = frameTimes?.memory() ?? [];
      frameTimes?.start();
      startTimes();
      lab?.startTimes();
      start = from;
      await animate((time) => {
        if (time - beat > 2000) {
          beat = time;
          lab?.beat();
        }
        if (time - from < MINUTE) return false;
        const { rate, text } = useful(version, from, time, java);
        rates.push(rate);
        java = frameTimes?.memory() ?? [];
        from = time;
        const minute = rates.length;
        const [heapJava, heapNative] = frameTimes?.heap() ?? [0, 0];
        const [level, heat] = frameTimes?.battery() ?? [0, 0];
        const thermal = frameTimes?.device()[2];
        void (frameTimes?.total() ?? Promise.resolve([0])).then(([total]) => stopped || onLine(`Minute ${minute} : ${text} ; mémoire totale ${mb(total! * 1024)}, Java ${mb(heapJava!)}, native ${mb(heapNative!)} ; batterie ${Math.round(level!)} %, ${comma(heat!)} °C, état thermique ${thermal}`));
        return minute === minutes;
      });
      frameTimes?.stop();
      if (stopped) return;
      const after = await kept();
      const change = after.map((v, i) => signed(v - before[i]!));
      // Comptage à part : il ralentit l'application.
      lab?.countAllocations(true);
      if (version === "Référence") startTimes();
      else lab?.startTimes();
      start = now();
      await animate((time) => time - start > 3000);
      const [objects, bytes] = lab?.countAllocations(false) ?? [0, 0];
      const images = Math.max(1, version === "Référence" ? stopTimes()[2]!.length : lab!.takeTimes(false)[4]!.length);
      const [first, last] = [rates[0]!, rates[rates.length - 1]!];
      return `${minutes} minutes complètes ; images par seconde ${rates.map((r) => comma(r)).join(" ; ")} ; dernière minute contre première ${comma(100 * (last / first - 1))} % ; mémoire gardée après nettoyage : Java ${change[0]}, native ${change[1]}, Hermes ${change[2]}, totale ${change[3]} ; ${Math.round(objects! / images)} objets Java créés par image, ${Math.round(bytes! / images / 1024)} Ko ; mises en arrière-plan ${away}`;
    };
    run().catch((e: unknown) => `échec : ${String(e)}`).then((line) => stopped || !line || onDone(line));
    return () => {
      stopped = true;
      player?.stop();
      listener.remove();
      frameTimes?.stop();
      stopTimes();
      lab?.takeTimes(false);
      current?.release();
    };
  }, []);
  return <Stage seen={seen} onFailure={(m) => onDone(`échec : ${m}`)} />;
}

interface Task {
  readonly name: string;
  readonly show: (p: Props) => ReactElement;
}
const PLANS = ["Comparer les versions (6 min)", "Dix minutes", "Vérifier les pixels (1 min)"] as const;
type Plan = (typeof PLANS)[number];

function tasksOf(plan: Plan, scene: LongName, version: Version): Task[] {
  const pixels = [...SCENE_NAMES, ...LONG_NAMES].map((s): Task => ({ name: `${s}, pixels`, show: (p) => <Pixels {...p} scene={s} /> }));
  if (plan === PLANS[2]) return pixels;
  if (plan === PLANS[1]) return [{ name: `Dix minutes, ${scene}, ${version}`, show: (p) => <Long {...p} scene={scene} version={version} minutes={10} /> }];
  const pace = (s: AnyScene, v: Version): Task => ({ name: `${s}, ${v}`, show: (p) => <Pace {...p} scene={s} version={v} /> });
  // Aller puis retour : la chaleur ne pénalise pas toujours la même version.
  return [...pixels, ...(["Phrase", ...LONG_NAMES] as const).flatMap((s) => [...VERSIONS, ...[...VERSIONS].reverse()].map((v) => pace(s, v)))];
}

interface Journal {
  readonly opening: number;
  /** Essai en cours, vide sinon. Encore rempli à l'ouverture : l'application s'est fermée pendant cet essai. */
  readonly doing: string;
  readonly lines: readonly string[];
}
let journal: Journal | null = null;
function save(next: Journal): Journal {
  journal = next;
  writeJournal(JSON.stringify(next), "audit");
  return next;
}
function begin(): Journal {
  if (journal) return journal;
  let old: Journal = { opening: 0, doing: "", lines: [] };
  try {
    old = { ...old, ...(JSON.parse(readJournal("audit") || "{}") as Partial<Journal>) };
  } catch {
    old = { opening: 0, doing: "", lines: ["journal précédent illisible"] };
  }
  const lines = [...old.lines];
  if (old.doing) lines.push(`INTERROMPU pendant « ${old.doing} »`, ...(lab?.exits() ?? []).slice(0, 2).map((e) => `Fermeture vue par Android : ${e}`), "Témoin :", ...(lab?.witness() ?? "").trimEnd().split("\n").slice(-25));
  return save({ opening: old.opening + 1, doing: "", lines: [...lines, `Ouverture ${old.opening + 1}`] });
}

export function Audit({ fonts }: { fonts: Fonts }) {
  const [state, setState] = useState(begin);
  const [active, setActive] = useState<{ readonly tasks: readonly Task[]; readonly at: number } | null>(null);
  const [scene, setScene] = useState<LongName>("2 000 caractères");
  const [version, setVersion] = useState<Version>("Référence");
  useEffect(() => {
    frameTimes?.keepAwake(active !== null);
    return () => frameTimes?.keepAwake(false);
  }, [active !== null]);
  useEffect(() => () => {
    if (journal?.doing) end("arrêté : page quittée");
  }, []);

  const add = (line: string, doing = journal!.doing) => {
    // Lu dans le journal d'Android par l'essai automatique.
    for (let i = 0; i < line.length; i += 3500) console.log(`SINUS_LIGNE ${line.slice(i, i + 3500)}`);
    setState(save({ ...journal!, doing, lines: [...journal!.lines, line].slice(-400) }));
  };
  const end = (how: string) => {
    lab?.unwatch(how);
    add(`Fin : ${how} ; ${device()}`, "");
    const notes = (lab?.witness() ?? "").trimEnd().split("\n");
    const own = notes.slice(notes.findLastIndex((n) => n.includes("début :")) + 1, -1);
    add(own.length ? `Témoin : ${own.join(" | ")}` : "Témoin : aucun blocage, aucune exception, aucune alerte de mémoire");
    console.log("SINUS_RESULTATS");
    setActive(null);
  };
  const start = (plan: Plan) => {
    const tasks = tasksOf(plan, scene, version);
    lab?.watch(plan);
    add(`Mesure « ${plan} » ; ${system()} ; ${device()}`, tasks[0]!.name);
    if (plan !== PLANS[1]) add(checkLab([...SCENE_NAMES, ...LONG_NAMES], fonts));
    lab?.beat();
    setActive({ tasks, at: 0 });
  };
  const next = (text: string) => {
    if (!journal!.doing) return;
    const { tasks, at } = active!;
    const following = tasks[at + 1];
    add(`${tasks[at]!.name} : ${text}`, following?.name ?? "bilan");
    if (following) setActive({ tasks, at: at + 1 });
    else end("terminé");
  };
  const task = active?.tasks[active.at];
  return (
    <>
      <Title>Audit des textes longs</Title>
      <Note>La référence est le composant déjà validé. Les versions 1, 2 et 3 s’ajoutent l’une à l’autre. Ne touchez pas l’écran pendant une mesure.</Note>
      {task ? (
        <>
          <Text style={{ fontSize: 15, color: INK }}>{`Essai ${active!.at + 1} sur ${active!.tasks.length} : ${task.name}`}</Text>
          <TaskView key={active!.at} task={task} fonts={fonts} onLine={add} onDone={next} />
          <Button label="Arrêter" onPress={() => end("arrêté avec le bouton")} />
        </>
      ) : (
        <>
          <Button label={PLANS[0]} onPress={() => start(PLANS[0])} />
          <Button label={PLANS[2]} onPress={() => start(PLANS[2])} />
          <Choice label="Longueur" options={LONG_NAMES} value={scene} onChange={setScene} />
          <Choice label="Version" options={VERSIONS} value={version} onChange={setVersion} />
          <Button label={PLANS[1]} onPress={() => start(PLANS[1])} />
        </>
      )}
      {!active && state.lines.length > 1 && (
        <>
          <Button label="Partager l’audit" onPress={() => void Share.share({ message: ["Démo Sinus, audit", ...state.lines, "Témoin complet :", lab?.witness() ?? ""].join("\n") }).catch(() => {})} />
          <Button label="Effacer l’audit" onPress={() => setState(save({ opening: state.opening, doing: "", lines: [`Ouverture ${state.opening}`] }))} />
        </>
      )}
      {!active && [...state.lines].reverse().slice(0, 80).map((line, i) => <Text key={i} selectable style={{ fontSize: 15, lineHeight: 22, color: INK }}>{line}</Text>)}
    </>
  );
}

function TaskView({ task, fonts, onDone, onLine }: Props & { task: Task }) {
  return useMemo(() => task.show({ fonts, onLine, onDone }), [task]);
}
