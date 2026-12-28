import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Text } from "react-native";
import type { Fonts } from "./checks";
import { animation, image, SCENE_NAMES } from "./methods";
import type { Frame, SceneName } from "./methods";
import { Picture } from "./Picture";
import { play } from "./player";
import type { Player } from "./player";
import { Choice, INK, Note, Title, Toggle } from "./ui";

const METHODS = ["D’origine", "Actuelle", "Calcul en avance"] as const;

/** La même scène, au même instant, avec chaque méthode. */
export function Viewer({ fonts }: { fonts: Fonts }) {
  const [scene, setScene] = useState<SceneName>("Phrase");
  const [method, setMethod] = useState<(typeof METHODS)[number]>("Actuelle");
  const [moving, setMoving] = useState(false);
  const [frames, setFrames] = useState<Frame[]>([]);
  const time = useRef(0);
  const count = useRef(0);
  const player = useRef<Player | null>(null);
  const source = useMemo(() => animation(scene, method === "D’origine" ? "avant" : "après", fonts), [scene, method, fonts]);
  useLayoutEffect(() => player.current?.painted(), [frames]);
  useEffect(() => {
    const make = (t: number) => image(source, t);
    if (!moving) return setFrames(make(time.current));
    const current = play({
      from: time.current,
      ahead: method === "Calcul en avance",
      make,
      show: (ready) => {
        time.current = ready.t;
        count.current++;
        setFrames(ready.frames);
      },
    });
    player.current = current;
    return () => {
      current.stop();
      player.current = null;
    };
  }, [source, method, moving]);
  return (
    <>
      <Title>Comparer à l’œil</Title>
      <Note>La même scène, au même instant. Changer de méthode ne change pas l’image, seulement sa fluidité.</Note>
      <Picture frames={frames} label={`Dessin : ${scene}`} />
      <Rate count={count} moving={moving} />
      <Choice label="Méthode" options={METHODS} value={method} onChange={setMethod} />
      <Choice label="Scène" options={SCENE_NAMES} value={scene} onChange={setScene} />
      <Toggle label="Animation" value={moving} onChange={setMoving} />
    </>
  );
}

/** Images préparées par seconde, relevées une fois par seconde. */
function Rate({ count, moving }: { count: { current: number }; moving: boolean }) {
  const [rate, setRate] = useState<number | null>(null);
  useEffect(() => {
    setRate(null);
    if (!moving) return;
    let last = performance.now();
    count.current = 0;
    const id = setInterval(() => {
      const now = performance.now();
      setRate(Math.round((count.current * 1000) / (now - last)));
      [last, count.current] = [now, 0];
    }, 1000);
    return () => clearInterval(id);
  }, [count, moving]);
  return <Text style={{ fontSize: 15, color: INK }}>{!moving ? "Image fixe" : rate === null ? "Mesure…" : `${rate} images par seconde`}</Text>;
}
