/* Étape 0 de docs/NATIVE_INTEGRATION_PLAN.md : les limites du prototype natif, tel qu'il est. */
import { useEffect, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { Share, Text } from "react-native";
import type { Fonts } from "./checks";
import { Endurance, Remounts } from "./Endurance";
import { frameTimes } from "./frameTimes";
import { readJournal, writeJournal } from "./journal";
import { LONG_NAMES } from "./longTexts";
import { SCENE_NAMES } from "./methods";
import type { AnyScene } from "./methods";
import { checkNative } from "./nativeDrawing";
import { device, Run, system } from "./Speed";
import type { Kind, Measured, Step } from "./Speed";
import { Button, INK, Note, Title } from "./ui";

const PLANS = {
  longueur: "1. Textes de plus en plus longs (4 min)",
  durée: "2. Dix minutes d’animation (11 min)",
  réouverture: "3. Vérifier après réouverture (30 s)",
} as const;
type Plan = keyof typeof PLANS;

/** Une mesure, enregistrée ligne par ligne : si l'application se ferme, on sait jusqu'où elle est allée. */
interface Record {
  readonly plan: Plan;
  readonly opening: number;
  readonly state: "en cours" | "terminée" | "arrêtée" | "interrompue";
  readonly doing: string;
  readonly lines: readonly string[];
}
interface Journal {
  readonly opening: number;
  readonly exits: readonly string[];
  readonly records: readonly Record[];
}

const REASONS: { readonly [code: number]: string } = {
  1: "arrêt par elle-même", 2: "arrêtée par le système", 3: "manque de mémoire", 4: "panne dans l’application", 5: "panne native",
  6: "application qui ne répond plus", 7: "échec au démarrage", 8: "autorisation changée", 9: "trop de ressources utilisées", 10: "fermée par l’utilisateur",
  11: "utilisateur arrêté", 12: "dépendance arrêtée", 13: "autre motif du système", 14: "mise en veille", 15: "état du paquet changé", 16: "application mise à jour",
};
const lastExit = (): string => {
  const exit = frameTimes?.exits()[0];
  return exit ? `${REASONS[exit[0]!] ?? `motif ${exit[0]}`}, ${new Date(exit[1]!).toLocaleTimeString("fr-FR")}, ${Math.round(exit[2]! / 1024)} Mo` : "inconnue";
};

/** Lu une seule fois par ouverture de l'application. Une mesure restée « en cours » a donc été interrompue. */
let journal: Journal | null = null;
function open(): Journal {
  if (journal) return journal;
  let old: Journal = { opening: 0, exits: [], records: [] };
  try {
    old = { ...old, ...(JSON.parse(readJournal() || "{}") as Partial<Journal>) };
  } catch {
    // Écriture coupée par une fermeture : on repart de zéro, sans bloquer la page.
    old = { opening: 0, exits: ["journal précédent illisible"], records: [] };
  }
  const opening = old.opening + 1;
  const exits = opening > 1 ? [...old.exits, `Avant l’ouverture ${opening} : ${lastExit()}`].slice(-5) : old.exits;
  const records = old.records.map((r) => (r.state === "en cours" ? { ...r, state: "interrompue" as const } : r));
  return save({ opening, exits, records });
}
function save(next: Journal): Journal {
  journal = next;
  writeJournal(JSON.stringify(next));
  return next;
}
const textOfRecord = (r: Record): string[] => [
  `${PLANS[r.plan]}, ouverture ${r.opening} : ${r.state}${r.state === "interrompue" || r.state === "arrêtée" ? ` pendant « ${r.doing} »` : ""}`,
  ...r.lines,
];

interface Task {
  readonly name: string;
  readonly show: (done: (text: string) => void, line: (text: string) => void) => ReactElement;
}

function tasksOf(plan: Plan, fonts: Fonts): Task[] {
  const run = (scene: AnyScene, kind: Kind, native = false): Task => {
    const step: Step = { scene, kind, native, method: "après", ahead: false, seconds: 6 };
    return {
      name: `${scene}, ${kind === "pixels" ? "pixels, JavaScript contre natif" : native ? "composant natif" : "méthode JavaScript"}`,
      show: (done) => <Run step={step} fonts={fonts} onDone={(m: Measured) => done(m.text)} />,
    };
  };
  if (plan === "longueur") {
    // Le natif d'abord : si la méthode JavaScript épuise le téléphone, sa mesure est déjà enregistrée.
    return (["Phrase", ...LONG_NAMES] as const).flatMap((scene) => [run(scene, "pixels"), run(scene, "animation", true), run(scene, "animation")]);
  }
  if (plan === "durée") {
    return [
      { name: "Phrase, dix minutes, composant natif", show: (done, line) => <Endurance fonts={fonts} minutes={10} onLine={line} onDone={done} /> },
      { name: "Montages répétés", show: (done) => <Remounts fonts={fonts} cycles={50} onDone={done} /> },
    ];
  }
  return [...SCENE_NAMES.map((scene) => run(scene, "pixels")), run("Phrase", "animation", true)];
}

const memoryLine = async (): Promise<string> => {
  const total = await frameTimes?.total();
  const [level, heat, plugged] = frameTimes?.battery() ?? [];
  return total ? `application entière ${Math.round(total[0]! / 1024)} Mo ; batterie ${Math.round(level!)} %, ${heat!.toFixed(1).replace(".", ",")} °C${plugged ? ", branchée" : ""}` : "sans relevés Android";
};

export function Limits({ fonts }: { fonts: Fonts }) {
  const [state, setState] = useState(open);
  const [active, setActive] = useState<{ readonly plan: Plan; readonly at: number } | null>(null);
  const tasks = useMemo(() => (active ? tasksOf(active.plan, fonts) : []), [active?.plan, fonts]);
  useEffect(() => {
    frameTimes?.keepAwake(active !== null);
    return () => frameTimes?.keepAwake(false);
  }, [active]);
  // Changer de page pendant une mesure l'arrête : le dire, plutôt que la laisser « en cours ».
  useEffect(() => () => finish("arrêtée"), []);

  /** Modifie la dernière mesure, et l'enregistre aussitôt. */
  const change = (edit: (r: Record) => Record) => {
    const records = journal!.records;
    setState(save({ ...journal!, records: [...records.slice(0, -1), edit(records[records.length - 1]!)] }));
  };
  const finish = (how: "terminée" | "arrêtée") => {
    if (journal?.records.at(-1)?.state !== "en cours") return;
    change((r) => ({ ...r, state: how, lines: [...r.lines, `Fin : ${device()}`] }));
    // Lu dans le journal d'Android par l'essai automatique.
    const last = journal.records.at(-1)!;
    for (const line of [`Mesure « ${PLANS[last.plan]} »`, ...last.lines]) console.log(`SINUS_LIGNE ${line}`);
    console.log("SINUS_RESULTATS");
    setActive(null);
  };
  const start = async (plan: Plan) => {
    const lines = [system(), `Début : ${device()} ; ${await memoryLine()}`, checkNative(fonts)];
    // Une seule mesure gardée par essai et par ouverture, dix au plus.
    const kept = journal!.records.filter((r) => r.plan !== plan || r.opening !== journal!.opening).slice(-9);
    setState(save({ ...journal!, records: [...kept, { plan, opening: journal!.opening, state: "en cours", doing: tasksOf(plan, fonts)[0]!.name, lines }] }));
    setActive({ plan, at: 0 });
  };
  const add = (line: string) => change((r) => ({ ...r, lines: [...r.lines, line] }));
  const task = active && tasks[active.at];
  const next = async (text: string) => {
    const { plan, at } = active!;
    const memory = await memoryLine();
    if (journal!.records.at(-1)?.state !== "en cours") return;
    add(`${tasks[at]!.name} : ${text} ; ensuite : ${memory}`);
    if (at + 1 === tasks.length) return finish("terminée");
    change((r) => ({ ...r, doing: tasks[at + 1]!.name }));
    setActive({ plan, at: at + 1 });
  };
  const all = [`Ouverture ${state.opening} de la démonstration`, ...state.exits, ...state.records.flatMap(textOfRecord)];

  return (
    <>
      <Title>Limites du composant natif</Title>
      <Note>Ne touchez pas l’écran pendant une mesure. Les résultats restent après la fermeture de l’application.</Note>
      {active && task
        ? (
          <>
            <Text style={{ fontSize: 15, color: INK }}>{`Essai ${active.at + 1} sur ${tasks.length} : ${task.name}`}</Text>
            <TaskView key={active.at} task={task} onDone={(text) => void next(text)} onLine={add} />
            <Button label="Arrêter la mesure" onPress={() => finish("arrêtée")} />
          </>
        )
        : (Object.keys(PLANS) as Plan[]).map((plan) => <Button key={plan} label={PLANS[plan]} onPress={() => void start(plan)} />)}
      {!active && state.records.length > 0 && <Button label="Partager les limites" onPress={() => void Share.share({ message: ["Démo Sinus, limites", ...all].join("\n") }).catch(() => {})} />}
      {all.map((line, i) => <Text key={i} selectable style={{ fontSize: 15, lineHeight: 22, color: INK }}>{line}</Text>)}
    </>
  );
}

/** Garde le même dessin tant que l'essai dure : une ligne enregistrée ne doit pas le relancer. */
function TaskView({ task, onDone, onLine }: { task: Task; onDone: (text: string) => void; onLine: (line: string) => void }) {
  return useMemo(() => task.show(onDone, onLine), [task]);
}
