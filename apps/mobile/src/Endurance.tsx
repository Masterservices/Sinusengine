import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import type { Fonts } from "./checks";
import { frameTimes } from "./frameTimes";
import { loadNative, nativeProblem, reportFailure, startTimes, stopTimes } from "./nativeDrawing";
import { Picture } from "./Picture";
import type { Shown } from "./Picture";
import { play } from "./player";
import { at, memory, middle, ms, now, steadiness } from "./Speed";

const MINUTE = 60_000;
/** Relevés vidés toutes les dix secondes : les garder dix minutes fausserait la mémoire mesurée. */
const HARVEST = 10_000;
const mb = (bytes: number) => `${Math.round(bytes / 1024 / 1024)} Mo`;

interface Minute {
  readonly rate: number;
  readonly total: number;
  readonly java: number;
  readonly native: number;
  readonly text: string;
}

/** Le composant natif anime la phrase sans arrêt. `onLine` reçoit une ligne par minute, `onDone` le bilan. */
export function Endurance({ fonts, minutes, onLine, onDone }: { fonts: Fonts; minutes: number; onLine: (line: string) => void; onDone: (line: string) => void }) {
  const [shown, setShown] = useState<Shown>([]);
  const failed = useRef<(message: string) => void>(() => {});
  useEffect(() => {
    const native = loadNative("Phrase", fonts);
    if (!native) {
      const id = setTimeout(() => onDone(`échec : ${nativeProblem()}`), 0);
      return () => clearTimeout(id);
    }
    const done: Minute[] = [];
    let away = 0;
    const listener = AppState.addEventListener("change", (state) => void (state === "active" || away++));
    let [times, frames, mounts, inside, heaps, waits]: [number[], number[][], number[][], number[][], number[][], number[]] = [[], [], [], [[], [], []], [], []];
    let lastTime = 0;
    const start = now();
    let [harvested, minute] = [start, start];
    let counters = { java: frameTimes?.memory() ?? [], hermes: memory() };
    const harvest = () => {
      const a = now();
      const taken = frameTimes?.take();
      const parts = stopTimes();
      startTimes();
      for (const f of taken?.frames ?? []) {
        if (f[10]! > 0) times.push(f[10]!);
        frames.push([f[2]!, f[4]!, f[8]!]);
      }
      for (const m of taken?.mounts ?? []) mounts.push([m[0]!]);
      parts.forEach((list, i) => inside[i]!.push(...list));
      const heap = frameTimes?.heap();
      if (heap) heaps.push(heap);
      waits.push(now() - a);
    };
    const report = (end: number) => {
      const java = frameTimes?.memory() ?? [];
      const hermes = memory();
      const span = (end - minute) / 1000;
      const rate = times.length / span;
      const steady = steadiness(times);
      const of = (rows: readonly number[][], c: number) => rows.map((r) => r[c]!);
      const low = [0, 1].map((c) => Math.min(...of(heaps, c)));
      const [level, heat] = frameTimes?.battery() ?? [];
      const thermal = frameTimes?.device()[2];
      const cleaning = java.map((v, i) => v - counters.java[i]!);
      const hermesCount = hermes && counters.hermes ? hermes.js_numGCs - counters.hermes.js_numGCs : 0;
      const line = `${rate.toFixed(1).replace(".", ",")} images par seconde${steady.text} ; préparation ${ms(middle(of(frames, 0)))}, application par React Native ${ms(middle(of(mounts, 0)))}, calcul ${ms(middle(inside[0]!))}, tracé ${ms(middle(inside[1]!))}, dessin ${ms(middle(inside[2]!))}, total d’une image ${ms(middle(of(frames, 2)))} (95 % sous ${ms(at(of(frames, 2), 0.95))}) ; nettoyages Java ${cleaning[1] ?? 0} dont bloquants ${cleaning[3] ?? 0}, Hermes ${hermesCount} ; mémoire Java ${mb(low[0]!)}, native ${mb(low[1]!)}, Hermes ${mb(hermes?.js_allocatedBytes ?? 0)}`;
      const own = ` ; batterie ${Math.round(level ?? 0)} %, ${(heat ?? 0).toFixed(1).replace(".", ",")} °C, état thermique ${thermal ?? "inconnu"} ; relevés ${ms(Math.max(...waits))} au plus`;
      const number = done.length + 1;
      const slot: Minute = { rate, total: 0, java: low[0]!, native: low[1]!, text: "" };
      done.push(slot);
      // Remis à zéro avant la lecture lente de la mémoire totale.
      [times, frames, mounts, inside, heaps, waits] = [[], [], [], [[], [], []], [], []];
      counters = { java, hermes };
      minute = end;
      void (frameTimes?.total() ?? Promise.resolve([0, 0])).then(([total, graphics]) => {
        done[number - 1] = { ...slot, total: total! };
        onLine(`Minute ${number} : ${line}, application entière ${mb(total! * 1024)} dont graphique ${mb(graphics! * 1024)}${own}`);
        if (number === minutes) onDone(balance(done, away));
      });
    };
    startTimes();
    frameTimes?.start();
    const player = play<Shown>({
      ahead: false,
      make: (t) => ({ source: native.id, params: native.params(t) }),
      show: (ready, time) => {
        // En arrière-plan, l'animation s'arrête : la coupure se verra dans la plus longue attente.
        lastTime = time;
        setShown(ready.frames);
        const whole = time - minute >= MINUTE;
        if (whole || time - harvested >= HARVEST) {
          harvest();
          harvested = time;
        }
        if (whole) {
          report(time);
          if (done.length === minutes) player.stop();
        }
      },
    });
    failed.current = (message) => {
      player.stop();
      reportFailure(message);
      onDone(`échec après ${Math.round((lastTime - start) / 1000)} s : ${message}`);
    };
    return () => {
      player.stop();
      listener.remove();
      frameTimes?.stop();
      stopTimes();
      native.release();
    };
  }, [fonts, minutes]);
  return <Picture shown={shown} label="Mesure : endurance" onFailure={(message) => failed.current(message)} />;
}

function balance(all: readonly Minute[], away: number): string {
  const [first, last] = [all[0]!, all[all.length - 1]!];
  // La première minute contient la mise en route : la mémoire se compare à partir de la deuxième.
  const second = all[Math.min(1, all.length - 1)]!;
  const signed = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1).replace(".", ",")}`;
  const change = (bytes: number) => `${signed(bytes / 1024 / 1024)} Mo`;
  return `${all.length} minutes sans interruption du composant ; images par seconde ${all.map((m) => Math.round(m.rate)).join(", ")} ; vitesse entre la première et la dernière minute ${signed(100 * (last.rate / first.rate - 1))} % ; mémoire entre la deuxième et la dernière minute : application entière ${change((last.total - second.total) * 1024)}, Java ${change(last.java - second.java)}, native ${change(last.native - second.native)} ; mises en arrière-plan ${away}`;
}

/** Monte et démonte le composant : la mémoire doit revenir à son niveau. Dix fois pour chauffer, puis `cycles` fois. */
export function Remounts({ fonts, cycles, onDone }: { fonts: Fonts; cycles: number; onDone: (line: string) => void }) {
  const [shown, setShown] = useState<Shown>([]);
  useEffect(() => {
    let stopped = false;
    const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));
    const round = async (count: number) => {
      for (let i = 0; i < count && !stopped; i++) {
        const native = loadNative("Phrase", fonts);
        if (!native) throw new Error(nativeProblem());
        setShown({ source: native.id, params: native.params(i / 10) });
        await wait(60);
        setShown([]);
        native.release();
        await wait(20);
      }
      // Le prototype libère une scène au bout d'une seconde.
      await wait(1500);
      frameTimes?.collect();
      await wait(500);
      const [java, native] = frameTimes?.heap() ?? [0, 0];
      const [total] = (await frameTimes?.total()) ?? [0];
      return { java: java!, native: native!, total: total! * 1024 };
    };
    const run = async () => {
      const before = await round(10);
      const after = await round(cycles);
      const change = (v: number) => `${v >= 0 ? "+" : "−"}${(Math.abs(v) / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
      return `${cycles} montages et démontages : mémoire Java ${change(after.java - before.java)}, native ${change(after.native - before.native)}, application entière ${change(after.total - before.total)}, après nettoyage. Une scène jamais libérée coûterait environ 0,25 Mo par montage`;
    };
    run().catch((e: unknown) => `échec : ${String(e)}`).then((line) => stopped || onDone(line));
    return () => void (stopped = true);
  }, [fonts, cycles]);
  return <Picture shown={shown} label="Mesure : montages" onFailure={reportFailure} />;
}
