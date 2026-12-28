import { useEffect, useMemo, useRef, useState } from "react";
import { Text } from "react-native";
import type { Fonts } from "./checks";
import { SCENE_NAMES } from "./methods";
import type { SceneName } from "./methods";
import { nativeProblem, reportFailure } from "./nativeDrawing";
import { openSource, Picture } from "./Picture";
import { Choice, INK, Note, Title, Toggle, useTime } from "./ui";

const CHOICES = ["Ancien affichage", "Nouvel affichage"] as const;

/** La même scène, au même instant, avec l'un ou l'autre affichage. */
export function Viewer({ fonts, start }: { fonts: Fonts; start: (typeof CHOICES)[number] }) {
  const [scene, setScene] = useState<SceneName>("Phrase");
  const [choice, setChoice] = useState<(typeof CHOICES)[number]>(start);
  const [moving, setMoving] = useState(false);
  const [failed, setFailed] = useState(nativeProblem());
  const time = useTime(moving);
  const wanted = choice === "Nouvel affichage" && !failed;
  const source = useMemo(() => openSource(scene, "après", wanted ? "nouveau" : "ancien", fonts), [scene, wanted, fonts]);
  useEffect(() => () => source.native?.release(), [source]);
  // Un envoi refusé est déjà signalé ; il reste à le montrer.
  useEffect(() => {
    if (wanted && !source.native) setFailed(nativeProblem());
  }, [source, wanted]);
  const fail = (message: string) => {
    reportFailure(message);
    setFailed(nativeProblem());
  };
  const shown = useMemo(() => source.at(time), [source, time]);
  return (
    <>
      <Title>Comparer à l’œil</Title>
      <Note>La même scène, au même instant, avec l’un ou l’autre affichage. Changer d’affichage ne change pas l’image.</Note>
      <Picture shown={shown} label={`Dessin : ${scene}`} onFailure={fail} />
      <Rate time={time} moving={moving} />
      <Choice label="Affichage" options={CHOICES} value={wanted ? choice : "Ancien affichage"} onChange={setChoice} />
      <Choice label="Scène" options={SCENE_NAMES} value={scene} onChange={setScene} />
      <Toggle label="Animation" value={moving} onChange={setMoving} />
      {failed !== "" && <Note>{`Retour à l’ancienne méthode : ${failed}.`}</Note>}
    </>
  );
}

/** Images préparées par seconde, relevées une fois par seconde. */
function Rate({ time, moving }: { time: number; moving: boolean }) {
  const count = useRef(0);
  const [rate, setRate] = useState<number | null>(null);
  useEffect(() => void count.current++, [time]);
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
  }, [moving]);
  return <Text style={{ fontSize: 15, color: INK }}>{!moving ? "Image fixe" : rate === null ? "Mesure…" : `${rate} images par seconde`}</Text>;
}
