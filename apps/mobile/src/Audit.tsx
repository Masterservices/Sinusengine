/* Audit des textes longs : la référence contre trois optimisations, sans rien changer à la référence. */
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactElement } from "react";
import { AppState, Share, StyleSheet, Text, View } from "react-native";
import type { Fonts } from "./checks";
import { frameTimes } from "./frameTimes";
import { checkLab, kindOf, lab, LabView, loadLab, VERSIONS } from "./lab";
import type { Version } from "./lab";
import { LONG_NAMES } from "./longTexts";
import type { LongName } from "./longTexts";
import { animation, image, SCENE_NAMES } from "./methods";
import type { AnyScene } from "./methods";
import { loadNative, nativeProblem, startTimes, stopTimes } from "./nativeDrawing";
import { Picture } from "./Picture";
import type { Shown } from "./Picture";
import { play } from "./player";
import { DAMAGED, groups, oldLines, parts, unfinished } from "./results";
import type { Session } from "./results";
import { launch, settle } from "./run";
import type { Run } from "./run";
import { at, device, memory, middle, ms, now, steadiness, system } from "./Speed";
import { Button, Choice, INK, Note, Title } from "./ui";

const LABEL = "Audit : dessin";
const comma = (v: number, digits = 1) => v.toFixed(digits).replace(".", ",");
const mb = (bytes: number) => `${comma(bytes / 1024 / 1024)} Mo`;
const signed = (bytes: number) => `${bytes >= 0 ? "+" : "−"}${mb(Math.abs(bytes))}`;

/** Ce qui est affiché : l'ancienne méthode ou la référence (Picture), ou une variante. */
type Seen = { readonly old: Shown } | { readonly source: number; readonly params: number[]; readonly version: Version };

function Stage({ seen, onFailure, turn = 0 }: { seen: Seen; onFailure: (message: string) => void; turn?: number }) {
  if ("old" in seen) return <Picture shown={seen.old} label={LABEL} onFailure={onFailure} />;
  const { level, late } = kindOf(seen.version);
  // Une autre version ou un autre tour : React détruit le composant et en crée un.
  const remount = `${seen.version} ${turn}`;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={LABEL} style={{ width: "100%", aspectRatio: 800 / 450, backgroundColor: "#fff", borderRadius: 12, overflow: "hidden" }}>
      {LabView && <LabView key={remount} style={StyleSheet.absoluteFill} source={seen.source} params={seen.params} level={level} late={late} onFailure={(e) => onFailure(e.nativeEvent.message)} />}
    </View>
  );
}

/** Une scène prête à animer, dans une version donnée. */
function open(scene: AnyScene, version: Version, fonts: Fonts): { id: number; see(t: number): Seen; release(): void } {
  if (version === "Référence") {
    const native = loadNative(scene, fonts);
    if (!native) throw new Error(nativeProblem());
    return { id: native.id, see: (t) => ({ old: { source: native.id, params: native.params(t) } }), release: native.release };
  }
  const loaded = loadLab(scene, fonts);
  return { id: loaded.id, see: (t) => ({ source: loaded.id, params: loaded.params(t), version }), release: loaded.release };
}

interface Props {
  readonly fonts: Fonts;
  readonly onLine: (line: string) => void;
  readonly onDone: (line: string) => void;
}

/** Lance une mesure à l'affichage du composant, et l'arrête à son retrait. Rend de quoi signaler une panne. */
function useRun({ onDone, onLine }: Props, body: (run: Run) => Promise<string>): (message: string) => void {
  const current = useRef<Run | null>(null);
  useEffect(() => {
    const run = launch(body, onDone, onLine);
    current.current = run;
    return () => run.stop();
  }, []);
  return (message) => current.current?.fail(message);
}

/** Pixels affichés, dès que l'image attendue est là. */
async function read(run: Run, kind: string, keep: boolean): Promise<[number, number, number]> {
  for (let i = 0; ; i++) {
    await run.pause(200);
    try {
      return (await lab!.pixels(LABEL, kind, keep)) as [number, number, number];
    } catch (e) {
      run.check();
      if (i === 40) throw e;
    }
  }
}

/** Anime jusqu'à ce que `until` soit vrai, ou jusqu'à l'arrêt. */
const animate = (run: Run, make: (t: number) => Seen, show: (seen: Seen) => void, until: (time: number) => boolean) =>
  run.until<void>((done) => {
    const player = play<Seen>({
      ahead: false,
      make,
      show: (r, time) => {
        show(r.frames);
        if (!until(time)) return;
        player.stop();
        done();
      },
    });
    return () => player.stop();
  });

/** L'ancienne méthode est retenue, puis la référence et les trois variantes lui sont comparées, aux mêmes instants. */
function Pixels(props: Props & { scene: AnyScene }) {
  const { fonts, scene } = props;
  const [seen, setSeen] = useState<Seen>({ old: [] });
  const fail = useRun(props, async (run) => {
    if (!lab) throw new Error("seulement dans l’application Android");
    const old = animation(scene, "après", fonts);
    const versions = VERSIONS.map((v) => ({ v, ...open(scene, v, fonts), wrong: 0 }));
    let total = 0;
    try {
      for (const t of [0, 0.7, 2.3]) {
        setSeen({ old: image(old, t) });
        // Le dessin précédent peut encore être à l'écran : l'ancienne méthode n'annonce pas la fin de son travail.
        await run.pause(600);
        const [, count, drawn] = await read(run, "SvgView", true);
        if (!drawn) throw new Error("image vide");
        total += count;
        for (const x of versions) {
          run.check();
          setSeen(x.see(t));
          if (x.v === "Référence") await run.pause(400);
          x.wrong += (await read(run, x.v === "Référence" ? "SinusDrawingView" : "LabView", false))[0];
          lab.beat();
        }
      }
    } finally {
      for (const x of versions) x.release();
    }
    return `${versions.map((x) => `${x.v} ${x.wrong}`).join(", ")} pixel(s) différent(s) sur ${total}, à 3 instants`;
  });
  return <Stage seen={seen} onFailure={fail} />;
}

/** Ce qui est arrivé à l'écran, d'après takeScreen. */
function onScreen(rows: readonly number[][]) {
  const images = rows.filter((r) => r[0]);
  const when = images.map((r) => r[4] || r[3] || r[2]!);
  // Moins de 4 ms avant la suivante : l'écran, rafraîchi toutes les 16,7 ms, ne montre que la seconde.
  const times = when.filter((t, i) => i + 1 === when.length || when[i + 1]! - t >= 4);
  const how = images.some((r) => r[4]) ? "prises par l’affichage" : images.some((r) => r[3]) ? "envoyées à l’affichage" : "dessinées";
  return { times, how, hidden: when.length - times.length, redrawn: rows.length - images.length };
}

/** Relevés d'une période. `asked` : images demandées par JavaScript. La cadence est celle des images présentées, jamais déduite d'une durée de calcul. */
function useful(version: Version, from: number, to: number, before: number[], asked: number, mountsOnly = false): { rate: number; text: string; raw: string } {
  const taken = frameTimes?.take();
  const parts = version === "Référence" ? stopTimes() : lab!.takeTimes(true);
  if (version === "Référence" && !mountsOnly) startTimes();
  const [received, replaced, skipped] = lab!.takeCounts() as [number, number, number, number];
  const { times, how, hidden, redrawn } = onScreen(lab!.takeScreen(false));
  const seconds = (to - from) / 1000;
  const rate = times.length / seconds;
  const list = (i: number) => parts[i] ?? [];
  const java = frameTimes?.memory() ?? [];
  const count = Math.max(1, times.length);
  const [bytes, cleanings, , blocking] = java.map((v, i) => v - before[i]!) as [number, number, number, number];
  const reference = version === "Référence";
  const whole = reference ? list(0).map((v, i) => v + (list(1)[i] ?? 0) + (list(2)[i] ?? 0)) : list(3);
  const got = reference ? list(0).length : received;
  const lost = [`${Math.max(0, asked - got)} avant d’atteindre le composant`, ...(reference ? [] : [`${replaced} avant calcul`, `${skipped} après calcul`]), `${hidden} trop tard pour l’écran`];
  return {
    rate,
    text: `${comma(rate)} images présentées par seconde (${how})${steadiness(times).text} ; images : ${asked} demandées, ${got} reçues, ${list(0).length} calculées, ${times.length} présentées, abandonnées ${lost.join(", ")} ; ${redrawn} dessins sans image nouvelle ; durées, sans rapport direct avec la cadence : calcul ${ms(middle(list(0)))}, tracé ${ms(middle(list(1)))}, dessin ${ms(middle(list(2)))}, image complète ${ms(middle(whole))} (95 % sous ${ms(at(whole, 0.95))})${reference ? "" : `, de la réception au dessin de la fenêtre ${ms(middle(list(4)))}`} ; fil d’affichage occupé par React Native ${ms(middle(taken?.mounts.map((m) => m[0]!) ?? []))} ; mémoire Java créée ${Math.round(bytes / count / 1024)} Ko par image, nettoyages ${cleanings} dont bloquants ${blocking}`,
    raw: `de ${Math.round(times[0] ?? 0)} à ${Math.round(times[times.length - 1] ?? 0)} ms, ${times.length} images et ${redrawn} autres dessins, attentes entre images présentées, ms : ${times.slice(1).map((t, i) => Math.round(t - times[i]!)).join(" ")}`,
  };
}

const WARM = 700;
function Pace(props: Props & { scene: AnyScene; version: Version }) {
  const { fonts, scene, version } = props;
  const [seen, setSeen] = useState<Seen>({ old: [] });
  const fail = useRun(props, async (run) => {
    const current = open(scene, version, fonts);
    const start = now();
    let from = 0;
    let before: number[] = [];
    let asked = 0;
    let end = 0;
    try {
      void lab?.followScreen(true);
      await animate(run, current.see, setSeen, (time) => {
        asked++;
        if (!from && time - start > WARM) {
          from = time;
          asked = 0;
          lab?.takeScreen(true);
          lab?.takeCounts();
          before = frameTimes?.memory() ?? [];
          frameTimes?.start();
          startTimes();
          lab?.startTimes();
        } else if (from && time - from >= 5000) {
          end = time;
          return true;
        }
        return false;
      });
      const { text, raw } = useful(version, from, end, before, asked, true);
      lab?.beat();
      run.line(`Brut, ${scene}, ${version} : ${raw}`);
      return text;
    } finally {
      await quiet();
      current.release();
    }
  });
  return <Stage seen={seen} onFailure={fail} />;
}

/** Éteint tous les relevés. Attendu avant la mesure suivante, qui rallume les siens. */
async function quiet(): Promise<void> {
  frameTimes?.stop();
  stopTimes();
  lab?.takeTimes(false);
  lab?.countAllocations(false);
  await lab?.followScreen(false);
}

const MINUTE = 60_000;
/** Animation sans arrêt. Aucune lecture lente sur le fil JavaScript, aucune attente de finaliseurs. */
function Long(props: Props & { scene: AnyScene; version: Version; minutes: number }) {
  const { fonts, scene, version, minutes } = props;
  const [seen, setSeen] = useState<Seen>({ old: [] });
  const fail = useRun(props, async (run) => {
    const rates: number[] = [];
    let away = 0;
    let asked = 0;
    const listener = AppState.addEventListener("change", (state) => void (state === "active" || away++));
    const kept = async () => {
      (globalThis as { gc?: () => void }).gc?.();
      lab?.clean();
      await run.pause(1500);
      const [java, native] = frameTimes?.heap() ?? [0, 0];
      const total = (await run.wait(async () => frameTimes?.total()))?.[0] ?? 0;
      return [java!, native!, memory()?.js_allocatedBytes ?? 0, total * 1024];
    };
    const current = open(scene, version, fonts);
    const move = (until: (time: number) => boolean) => animate(run, current.see, setSeen, (time) => {
      asked++;
      return until(time);
    });
    try {
      let start = now();
      await move((time) => time - start > 5000);
      const before = await kept();
      let [from, beat] = [now(), 0];
      let java = frameTimes?.memory() ?? [];
      frameTimes?.start();
      startTimes();
      lab?.startTimes();
      await run.wait(async () => lab?.followScreen(true));
      [from, asked] = [now(), 0];
      lab?.takeCounts();
      start = from;
      await move((time) => {
        if (time - beat > 2000) {
          beat = time;
          lab?.beat();
        }
        if (time - from < MINUTE) return false;
        const { rate, text } = useful(version, from, time, java, asked);
        asked = 0;
        rates.push(rate);
        java = frameTimes?.memory() ?? [];
        from = time;
        const minute = rates.length;
        const [heapJava, heapNative] = frameTimes?.heap() ?? [0, 0];
        const [level, heat, plugged] = frameTimes?.battery() ?? [0, 0, 0];
        const thermal = frameTimes?.device()[2];
        void (frameTimes?.total() ?? Promise.resolve([0])).then(([total]) => run.line(`Minute ${minute} : ${text} ; mémoire totale ${mb(total! * 1024)}, Java ${mb(heapJava!)}, native ${mb(heapNative!)} ; batterie ${Math.round(level!)} %, ${plugged ? "en charge" : "débranchée"}, ${comma(heat!)} °C, état thermique ${thermal}`));
        return minute === minutes;
      });
      frameTimes?.stop();
      const after = await kept();
      const change = after.map((v, i) => signed(v - before[i]!));
      // Comptage à part : il ralentit l'application.
      lab?.countAllocations(true);
      if (version === "Référence") startTimes();
      else lab?.startTimes();
      start = now();
      await move((time) => time - start > 3000);
      const [objects, bytes] = lab?.countAllocations(false) ?? [0, 0];
      const images = Math.max(1, version === "Référence" ? stopTimes()[2]!.length : lab!.takeTimes(false)[3]!.length);
      const [first, last] = [rates[0]!, rates[rates.length - 1]!];
      return `${minutes} minutes complètes ; images présentées par seconde ${rates.map((r) => comma(r)).join(" ; ")} ; dernière minute contre première ${comma(100 * (last / first - 1))} % ; mémoire gardée après nettoyage : Java ${change[0]}, native ${change[1]}, Hermes ${change[2]}, totale ${change[3]} ; ${Math.round(objects! / images)} objets Java créés par image, ${Math.round(bytes! / images / 1024)} Ko ; mises en arrière-plan ${away}`;
    } finally {
      listener.remove();
      await quiet();
      current.release();
    }
  });
  return <Stage seen={seen} onFailure={fail} />;
}

/** De la demande d'un nouveau texte à son arrivée à l'écran, cinq fois. Même mesure pour toutes les versions. */
function Swap(props: Props & { scene: AnyScene; version: Version }) {
  const { fonts, scene, version } = props;
  const [seen, setSeen] = useState<Seen>({ old: [] });
  const fail = useRun(props, async (run) => {
    const opened: ReturnType<typeof open>[] = [];
    /** Instant où cette scène paraît pour la première fois. */
    const arrival = async (id: number) => {
      for (const end = now() + 8000; now() < end; await run.pause(20)) {
        const row = lab!.takeScreen(false).find((r) => r[0] && r[1] === id);
        if (row) return row[4] || row[3] || row[2]!;
      }
      throw new Error("le nouveau texte n’est jamais arrivé à l’écran");
    };
    try {
      const first = open("Phrase", version, fonts);
      opened.push(first);
      await run.wait(() => lab!.followScreen(true));
      const rows: number[][] = [];
      for (let i = 0; i < 5; i++) {
        setSeen(first.see(i));
        await arrival(first.id);
        await run.pause(300);
        lab!.takeScreen(true);
        const start = lab!.clock();
        const next = open(scene, version, fonts);
        opened.push(next);
        const prepared = lab!.clock();
        setSeen(next.see(0.7));
        const there = await arrival(next.id);
        rows.push([there - start, prepared - start, there - prepared]);
        lab!.beat();
      }
      const column = (i: number) => rows.map((r) => r[i]!);
      return `du nouveau texte demandé à l’écran ${ms(middle(column(0)))}, dont préparation JavaScript et envoi ${ms(middle(column(1)))}, puis première image ${ms(middle(column(2)))} ; brut, total/préparation en ms : ${rows.map((r) => `${Math.round(r[0]!)}/${Math.round(r[1]!)}`).join(" ")}`;
    } finally {
      await quiet();
      opened.forEach((o) => o.release());
    }
  });
  return <Stage seen={seen} onFailure={fail} />;
}

/** Optimisation 3 : retraits, remises et destructions pendant une construction, puis une image exacte. Téléphone simulé. */
function Cycle(props: Props & { scene: AnyScene }) {
  const { fonts, scene } = props;
  const [seen, setSeen] = useState<Seen | null>({ old: [] });
  const [turn, setTurn] = useState(0);
  const fail = useRun(props, async (run) => {
    let player: ReturnType<typeof play> | null = null;
    const current = open(scene, "3. Hors écran", fonts);
    try {
      const wrong: number[] = [];
      const check = async (t: number) => {
        player!.stop();
        setSeen({ old: image(animation(scene, "après", fonts), t) });
        await run.pause(1500);
        const [, , drawn] = await read(run, "SvgView", true);
        if (!drawn) throw new Error("image vide");
        setSeen(current.see(t));
        wrong.push((await read(run, "LabView", false))[0]);
        lab!.beat();
      };
      const move = () => void (player = play<Seen>({ ahead: false, make: current.see, show: (r) => setSeen(r.frames) }));
      const [created] = lab!.lifecycle();
      move();
      await run.pause(500);
      // Le même composant, retiré et remis sans passer par React.
      const left = await run.wait(() => lab!.churn(LABEL, 150), () => void lab!.stopWork());
      await check(0.7);
      // React détruit et recrée le composant, image en cours ou non.
      move();
      for (let i = 1; i <= 100; i++) {
        setTurn(i);
        await run.pause(10 + ((i * 7) % 60));
      }
      await check(2.3);
      setSeen(null);
      await run.pause(1500);
      const [total, alive, violations] = lab!.lifecycle();
      if (left || alive || violations || wrong.some((w) => w)) throw new Error(`remises manquées ${left}, fils restants ${alive}, partages interdits ${violations}, pixels ${wrong.join("/")}`);
      return `150 retraits et remises, 100 destructions, ${total! - created!} générations ; fils restants 0, partages interdits 0, pixels différents ${wrong.join(" puis ")}`;
    } finally {
      (player as ReturnType<typeof play> | null)?.stop();
      current.release();
    }
  });
  return seen ? <Stage seen={seen} turn={turn} onFailure={fail} /> : null;
}

/** Construction du tracé seule, pour 1, 2 et 4 fils et trois écarts entre objets. Chaque durée est gardée. */
function Parallel(props: Props) {
  useRun(props, async (run) => {
    const { id, params, release } = loadLab("2 000 caractères", props.fonts);
    const beat = setInterval(() => lab?.beat(), 2000);
    try {
      const images = Array.from({ length: 20 }, (_, i) => params(i * 0.05)).flat();
      const [head, ...lines] = await run.wait(() => lab!.parallel(id, images, 8, 30), () => void lab!.stopWork());
      lines.forEach((l) => run.line(l));
      return head!;
    } finally {
      clearInterval(beat);
      release();
    }
  });
  return <Note>Mesure sans dessin à l’écran.</Note>;
}

interface Task {
  readonly name: string;
  readonly show: (p: Props) => ReactElement;
}
const PLANS = ["Comparer les versions", "Dix minutes", "Vérifier les pixels", "Changer de texte", "Mesurer le parallélisme", "Cycle de vie de la version 3"] as const;
type Plan = (typeof PLANS)[number];

function tasksOf(plan: Plan, scene: LongName, version: Version): Task[] {
  const pixels = [...SCENE_NAMES, ...LONG_NAMES].map((s): Task => ({ name: `${s}, pixels`, show: (p) => <Pixels {...p} scene={s} /> }));
  switch (plan) {
    case "Vérifier les pixels":
      return pixels;
    case "Dix minutes":
      return [{ name: `Dix minutes, ${scene}, ${version}`, show: (p) => <Long {...p} scene={scene} version={version} minutes={10} /> }];
    case "Changer de texte":
      return LONG_NAMES.flatMap((s) => VERSIONS.map((v): Task => ({ name: `Changement de texte, ${s}, ${v}`, show: (p) => <Swap {...p} scene={s} version={v} /> })));
    case "Mesurer le parallélisme":
      return [{ name: "Parallélisme", show: (p) => <Parallel {...p} /> }];
    case "Cycle de vie de la version 3":
      return (["Phrase", "500 caractères", "2 000 caractères"] as const).map((s) => ({ name: `Cycle de vie, ${s}`, show: (p) => <Cycle {...p} scene={s} /> }));
  }
  const pace = (s: AnyScene, v: Version): Task => ({ name: `${s}, ${v}`, show: (p) => <Pace {...p} scene={s} version={v} /> });
  // Aller puis retour : la chaleur ne pénalise pas toujours la même version.
  return [...pixels, ...(["Phrase", ...LONG_NAMES] as const).flatMap((s) => [...VERSIONS, ...[...VERSIONS].reverse()].map((v) => pace(s, v)))];
}

/** Lignes du groupe en cours, et essai commencé. Tout est aussi sur disque, ligne par ligne : voir Journal.kt. */
interface Log {
  readonly lines: readonly string[];
  readonly doing: string;
  /** Groupes rangés, du plus ancien au plus récent. */
  readonly stored: readonly (readonly string[])[];
}
let journal: Log | null = null;
/** Une écriture impossible est montrée, et n'arrête pas la mesure. */
let trouble = "";
function write(kind: "L" | "D" | "R", text: string): void {
  try {
    lab?.write(kind, text);
  } catch (e) {
    trouble = `ÉCRITURE IMPOSSIBLE, partagez avant de fermer : ${String(e)}`;
  }
}
/** Une seule fois par ouverture de l'application. */
function begin(): Log {
  if (journal) return journal;
  if (!lab) return (journal = { lines: [], doing: "", stored: [] });
  let sessions: Session[] = [];
  try {
    sessions = lab.openJournal();
  } catch (e) {
    trouble = `JOURNAL IMPOSSIBLE À OUVRIR, partagez avant de fermer : ${String(e)}`;
  }
  const all = groups(sessions);
  const cut = unfinished(sessions.at(-2));
  const lines = [`Ouverture ${sessions.length} ; ${lab.opening().join(" ; ")}`];
  if (cut) lines.push(`INTERROMPU pendant « ${cut} »`);
  // Le motif d'Android sert aussi quand aucun essai n'était en cours : il dit si le téléphone s'est coupé.
  lines.push(...lab.exits().slice(0, 2).map((e) => `Fermeture vue par Android : ${e}`));
  if (cut) lines.push("Témoin :", ...lab.witness().trimEnd().split("\n").slice(-25));
  lines.forEach((l) => write("L", l));
  return (journal = { lines: [...all.at(-1)!, ...lines], doing: "", stored: all.slice(0, -1) });
}
function add(line: string, doing = journal!.doing): void {
  write("L", line);
  if (doing !== journal!.doing) write("D", doing);
  journal = { ...journal!, doing, lines: [...journal!.lines, line] };
  // Lu dans le journal d'Android par l'essai automatique.
  for (let i = 0; i < line.length; i += 3500) console.log(`SINUS_LIGNE ${line.slice(i, i + 3500)}`);
}
/** Range : les lignes restent dans leurs fichiers, et un nouveau groupe commence. */
function store(): void {
  write("R", "");
  journal = { doing: "", lines: [], stored: [...journal!.stored, journal!.lines] };
}
/** Boutons de partage d'un texte, en plusieurs parties s'il est trop long pour Android. */
function ShareLines({ label, lines }: { label: string; lines: () => readonly string[] }) {
  const [many, setMany] = useState<readonly string[]>([]);
  const send = (message: string) => void Share.share({ message }).catch(() => {});
  return (
    <>
      <Button label={label} onPress={() => {
        const texts = parts(lines());
        if (texts.length < 2) send(texts[0] ?? "");
        else setMany(texts);
      }} />
      {many.map((text, i) => <Button key={i} label={`${label}, partie ${i + 1} sur ${many.length}`} onPress={() => send(text)} />)}
    </>
  );
}

export function Audit({ fonts }: { fonts: Fonts }) {
  const [state, setState] = useState(begin);
  const old = useMemo(() => lab?.oldJournals() ?? [], []);
  const [exported, setExported] = useState("");
  const [active, setActive] = useState<{ readonly tasks: readonly Task[]; readonly at: number } | null>(null);
  const [stopping, setStopping] = useState(false);
  const [scene, setScene] = useState<LongName>("2 000 caractères");
  const [version, setVersion] = useState<Version>("Référence");
  useEffect(() => {
    frameTimes?.keepAwake(active !== null);
    return () => frameTimes?.keepAwake(false);
  }, [active !== null]);
  useEffect(() => () => {
    if (journal?.doing) end("arrêté : page quittée");
  }, []);

  const note = (line: string, doing?: string) => {
    add(line, doing);
    setState(journal!);
  };
  const end = (how: string) => {
    lab?.unwatch(how);
    note(`Fin : ${how} ; ${device()}`, "");
    const notes = (lab?.witness() ?? "").trimEnd().split("\n");
    const own = notes.slice(notes.findLastIndex((n) => n.includes("début :")) + 1, -1);
    note(own.length ? `Témoin : ${own.join(" | ")}` : "Témoin : aucun blocage, aucune exception, aucune alerte de mémoire");
    console.log("SINUS_RESULTATS");
    setActive(null);
  };
  /** Le composant reste affiché jusqu'à la vraie fin du travail. */
  const stop = async () => {
    if (stopping) return;
    setStopping(true);
    await settle();
    if (journal!.doing) end(`arrêté avec le bouton, travaux restants ${lab?.workLeft() ?? 0}`);
    setStopping(false);
  };
  const start = (plan: Plan) => {
    const tasks = tasksOf(plan, scene, version);
    // Avant une mesure, jamais pendant : l'affichage de très longs résultats la gênerait.
    if (journal!.lines.length > 300) store();
    lab?.watch(plan);
    note(`Mesure « ${plan} » ; ${system()} ; ${device()} ; ${frameTimes?.battery()[2] ? "en charge" : "débranché"}`, tasks[0]!.name);
    if (plan === "Comparer les versions" || plan === "Vérifier les pixels") note(checkLab([...SCENE_NAMES, ...LONG_NAMES], fonts));
    lab?.beat();
    setActive({ tasks, at: 0 });
  };
  const next = (text: string) => {
    if (!journal!.doing || !active) return;
    const { tasks, at } = active;
    const following = tasks[at + 1];
    note(`${tasks[at]!.name} : ${text}`, following?.name ?? "bilan");
    if (following) setActive({ tasks, at: at + 1 });
    else end(text.startsWith("échec") ? "échec" : "terminé");
  };
  const task = active?.tasks[active.at];
  return (
    <>
      <Title>Audit des textes longs</Title>
      <Note>{`La référence est le composant déjà validé. La version 2 contient la 1. « bis » change seulement le moment où l’image est peinte. ${lab?.simulated ? "La version 3 contient la 2." : "La version 3 n’est pas proposée sur ce téléphone."} Ne touchez pas l’écran pendant une mesure.`}</Note>
      {trouble !== "" && <Note>{trouble}</Note>}
      {!active && [...state.stored.flat(), ...state.lines].filter((l) => l.startsWith(DAMAGED)).map((l, i) => <Note key={i}>{l}</Note>)}
      {task ? (
        <>
          <Text style={{ fontSize: 15, color: INK }}>{`Essai ${active!.at + 1} sur ${active!.tasks.length} : ${task.name}`}</Text>
          <TaskView key={active!.at} task={task} fonts={fonts} onLine={note} onDone={next} />
          <Button label={stopping ? "Arrêt en cours" : "Arrêter"} onPress={() => void stop()} />
        </>
      ) : (
        <>
          {PLANS.filter((p) => p !== "Dix minutes" && (p !== "Cycle de vie de la version 3" || lab?.simulated)).map((p) => <Button key={p} label={p} onPress={() => start(p)} />)}
          <Choice label="Longueur" options={LONG_NAMES} value={scene} onChange={setScene} />
          <Choice label="Version" options={VERSIONS} value={version} onChange={setVersion} />
          <Button label="Dix minutes" onPress={() => start("Dix minutes")} />
        </>
      )}
      {!active && lab && (
        <>
          <Button label="Enregistrer une copie" onPress={() => void lab!.export().then((t) => `Copie enregistrée : ${t}`, (e: unknown) => `Copie impossible : ${String(e)}`).then((t) => {
            console.log(`SINUS_COPIE ${t}`);
            setExported(t);
          })} />
          {exported !== "" && <Note>{exported}</Note>}
          <ShareLines label="Partager l’audit" lines={() => ["Démo Sinus, audit", ...state.lines, "Témoin complet :", lab!.witness()]} />
          <Button label="Ranger l’audit" onPress={() => {
            store();
            setState(journal!);
          }} />
          {state.stored.map((lines, i) => <ShareLines key={i} label={`Partager l’archive ${i + 1}`} lines={() => [`Démo Sinus, archive ${i + 1}`, ...lines]} />)}
          {old.map(([name, text, about]) => <ShareLines key={name} label={`Partager l’ancien ${name}`} lines={() => [`Démo Sinus, ancien ${name}`, ...oldLines(text!, about!), "Témoins rangés :", lab!.oldWitness()]} />)}
        </>
      )}
      {!active && [...state.lines].filter((l) => !l.startsWith("Brut")).reverse().slice(0, 80).map((line, i) => <Text key={i} selectable style={{ fontSize: 15, lineHeight: 22, color: INK }}>{line}</Text>)}
    </>
  );
}

function TaskView({ task, fonts, onDone, onLine }: Props & { task: Task }) {
  return useMemo(() => task.show({ fonts, onLine, onDone }), [task]);
}
