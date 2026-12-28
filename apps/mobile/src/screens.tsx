import { useMemo, useState } from "react";
import { TextInput, View } from "react-native";
import Svg, { Line, Path } from "react-native-svg";
import { limitHarmonics, polylinesToPathData, strain } from "@masterservices/sinusengine/shape";
import type { Layer, Point, Polyline } from "@masterservices/sinusengine/shape";
import { animateLayer } from "@masterservices/sinusengine/motion";
import type { Motion } from "@masterservices/sinusengine/motion";
import { GlyphOutlines, layoutText, STYLES, undulate } from "@masterservices/sinusengine/typography";
import type { SinusFont } from "@masterservices/sinusengine/typography";
import type { Fonts } from "./checks";
import { scene } from "./generated/scene";
import { GRID, outline, SHAPE_NAMES, SHAPES, WAVE_SHAPES } from "./shapes";
import type { ShapeName, WaveShapeName } from "./shapes";
import { BLUE, Choice, Drawing, INK, Note, RED, Slider, Title, Toggle, useTime } from "./ui";

const TAU = 2 * Math.PI;
const BOX = [-110, -110, 220, 220];
const decimal = (v: number, digits = 2) => v.toFixed(digits).replace(".", ",");

export function Shapes() {
  const [name, setName] = useState<ShapeName>("Étoile");
  const [target, setTarget] = useState<WaveShapeName>("Étoile");
  const [count, setCount] = useState(6);
  const built = useMemo(() => limitHarmonics(WAVE_SHAPES[target], count), [target, count]);
  return (
    <>
      <Title>Formes exactes</Title>
      <Note>Chaque forme est calculée à partir d’ondes. Ses angles restent nets.</Note>
      <Choice label="Forme" options={SHAPE_NAMES} value={name} onChange={setName} />
      <Drawing label={`Forme : ${name}`} box={BOX} layers={[{ shape: SHAPES[name], fill: BLUE }]} />
      <Title>Construire une forme onde par onde</Title>
      <Note>En rouge, la forme visée. Plus on ajoute d’ondes, plus le tracé s’en approche.</Note>
      <Choice label="Forme visée" options={["Étoile", "Carré"]} value={target} onChange={setTarget} />
      <Slider label="Nombre d’ondes par axe" value={count} min={1} max={60} step={1} onChange={setCount} />
      <Drawing label={`${target} avec ${count} ondes par axe`} box={BOX} layers={[outline(WAVE_SHAPES[target], RED), { shape: built, fill: BLUE, opacity: 0.35 }, outline(built, INK, 1.5)]} />
    </>
  );
}

export function Deformations() {
  const [name, setName] = useState<ShapeName | "Grille">("Grille");
  const [amplitude, setAmplitude] = useState(6);
  const [waves, setWaves] = useState(1.5);
  const [axis, setAxis] = useState<"Hauteur" | "Largeur" | "Les deux">("Hauteur");
  const [moving, setMoving] = useState(true);
  const time = useTime(moving);
  const frequency = waves / 160;
  const phase = TAU * ((time * 0.4) % 1);
  const deformation = {
    x: axis === "Hauteur" ? [] : [{ frequency: [0, frequency] as const, amplitude, phase }],
    y: axis === "Largeur" ? [] : [{ frequency: [frequency, 0] as const, amplitude, phase }],
  };
  const force = strain(deformation);
  const shape = name === "Grille" ? GRID : SHAPES[name];
  const layer: Layer = name === "Grille" ? outline(shape, BLUE, 1.5) : { shape, fill: BLUE, opacity: 0.85 };
  return (
    <>
      <Title>Une onde traverse la forme</Title>
      <Note>Chaque point se déplace selon sa place. En rouge, la forme d’origine.</Note>
      <Drawing label={`${name} déformé par une onde`} box={BOX} layers={[{ ...layer, deformation }, outline(shape, RED, 0.6)]} />
      <Toggle label="Animation" value={moving} onChange={setMoving} />
      <Choice label="Forme" options={["Grille", ...SHAPE_NAMES]} value={name} onChange={setName} />
      <Choice label="Déplacement" options={["Hauteur", "Largeur", "Les deux"]} value={axis} onChange={setAxis} />
      <Slider label="Force" value={amplitude} min={0} max={25} step={0.5} format={(v) => decimal(v, 1)} onChange={setAmplitude} />
      <Slider label="Nombre d’ondulations" value={waves} min={0.5} max={5} step={0.25} format={decimal} onChange={setWaves} />
      <Note>
        {`Étirement : ${decimal(force)}. `}
        {force < 1 ? "Sous 1, le moteur garantit que les traits ne se croisent pas." : "À partir de 1, cette garantie disparaît : la forme peut se replier."}
      </Note>
    </>
  );
}

type Mode = "Origine" | "Globale" | "Locale";

export function Letters({ fonts }: { fonts: Fonts }) {
  const [mode, setMode] = useState<Mode>("Locale");
  const [amplitude, setAmplitude] = useState(0.05);
  const [moving, setMoving] = useState(true);
  const phase = TAU * ((useTime(moving) * 0.3) % 1);
  const font = fonts.literata;
  const layout = useMemo(() => layoutText(font, "Sinus é", { size: 100, style: STYLES.reading }), [font]);
  // Style ondulé d'amplitude nulle : contours d'origine, avec assez de points sur les parties droites.
  const glyphs = useMemo(() => {
    const outlines = new GlyphOutlines(font, { ...STYLES.reading, undulation: { amplitude: 0, frequency: 1, phase: 0 } });
    return layout.lines[0]!.glyphs.map((g) => ({ x: g.x, lines: outlines.get(g.glyph) }));
  }, [font, layout]);
  const draw = (move: (p: Point, letter: number) => Point) =>
    glyphs.map((g, i) => polylinesToPathData(g.lines.map((l) => l.map((p): Point => {
      const [x, y] = move(p, i);
      return [x * 100 + g.x, y * 100];
    })))).join("");
  const moved: Record<Mode, (p: Point, letter: number) => Point> = {
    Origine: (p) => p,
    Globale: ([x, y], i) => [x, y + 1.6 * amplitude * Math.sin(phase - i * 1.5)],
    Locale: (p) => undulate(p, { amplitude, frequency: 1.1, phase }),
  };
  // Le contour rouge ne bouge pas : inutile de le réécrire à chaque image.
  const still = useMemo(() => draw(moved.Origine), [glyphs]);
  const box = `-10 -105 ${layout.width + 20} 150`;
  return (
    <>
      <Title>Globale ou locale ?</Title>
      <View accessible accessibilityRole="image" accessibilityLabel={`Le mot Sinus, déformation : ${mode}`} style={{ width: "100%", aspectRatio: (layout.width + 20) / 150, backgroundColor: "#fff", borderRadius: 12 }}>
        <Svg width="100%" height="100%" viewBox={box}>
          <Line x1={-10} x2={layout.width + 10} y1={0} y2={0} stroke="#b9c0c8" strokeWidth={0.6} />
          <Path d={draw(moved[mode])} fill={INK} opacity={0.85} />
          {mode !== "Origine" && <Path d={still} fill="none" stroke={RED} strokeWidth={0.7} />}
        </Svg>
      </View>
      <Choice label="Déformation" options={["Origine", "Globale", "Locale"]} value={mode} onChange={setMode} />
      <Toggle label="Animation" value={moving} onChange={setMoving} />
      <Slider label="Force, en part de la taille" value={amplitude} min={0} max={0.07} step={0.002} format={(v) => `${decimal(v * 100, 1)} %`} onChange={setAmplitude} />
      <Note>
        {mode === "Origine" ? "Les lettres telles que la police les définit."
          : mode === "Globale" ? "Une seule valeur par lettre : la lettre bouge en bloc, sa forme ne change pas."
          : "Une valeur par point : le point du i, l’accent, les boucles et les barres bougent différemment."}
      </Note>
      <Note>Limite actuelle : une même onde traverse toute la lettre. Le moteur ne sait pas encore régler séparément la boucle, la barre ou l’accent.</Note>
    </>
  );
}

const loop = (amplitude: number, offset = 0, frequency = 0.5) => ({ offset, waves: [{ frequency, amplitude, phase: 0 }] });
const MOTIONS = {
  Position: { x: loop(35) },
  Rotation: { rotation: { waves: [], slope: 1 } },
  Taille: { scaleX: loop(0.3, 0.8), scaleY: loop(0.3, 0.8) },
  Onde: { deformation: { x: [], y: [{ frequency: [1 / 90, 0], amplitude: 9, phase: 0, rate: 0.6 }] } },
} satisfies Record<string, Motion>;
type MotionName = keyof typeof MOTIONS;

export function Animations() {
  const [moving, setMoving] = useState(true);
  const [height, setHeight] = useState(1);
  const [chosen, setChosen] = useState<readonly MotionName[]>(["Rotation", "Onde"]);
  const time = useTime(moving);
  const star = animateLayer({ shape: SHAPES.Étoile, fill: BLUE }, chosen.map((n) => MOTIONS[n]), time);
  return (
    <>
      <Title>Une scène entière</Title>
      <Note>Mer, bateau, drapeau et soleil sont calculés à chaque image. Le bateau suit exactement la vague.</Note>
      <Drawing label="Un bateau sur la mer" box={[0, 0, 800, 450]} tolerance={0.5} layers={scene(time, height)} />
      <Slider label="Hauteur des vagues" value={height} min={0} max={2} step={0.1} format={(v) => decimal(v, 1)} onChange={setHeight} />
      <Toggle label="Animation" value={moving} onChange={setMoving} />
      <Title>Combiner des mouvements</Title>
      <Drawing label={`Étoile animée : ${chosen.join(", ") || "immobile"}`} box={BOX} layers={[star]} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {(Object.keys(MOTIONS) as MotionName[]).map((n) => (
          <Toggle key={n} label={n} value={chosen.includes(n)} onChange={(on) => setChosen(on ? [...chosen, n] : chosen.filter((c) => c !== n))} />
        ))}
      </View>
    </>
  );
}

const STYLE_NAMES = { Lecture: "reading", Naturel: "natural", Géométrique: "geometric", Calligraphique: "calligraphic", Simplifié: "simplified" } as const;

/** Un texte mis en page puis dessiné par Sinus : aucune police du téléphone n'est utilisée. */
export function SinusText({ font, text, size, width, style, ligatures }: { font: SinusFont; text: string; size: number; width: number; style: keyof typeof STYLES; ligatures: boolean }) {
  const { layout, path } = useMemo(() => {
    const layout = layoutText(font, text, { size, width, style: STYLES[style], ligatures });
    const outlines = new GlyphOutlines(font, STYLES[style]);
    const lines: Polyline[] = layout.lines.flatMap((line) => line.glyphs.flatMap((g) => outlines.get(g.glyph, g.start).map((l) => l.map((p): Point => [p[0] * size + g.x, p[1] * size + line.y]))));
    return { layout, path: polylinesToPathData(lines) };
  }, [font, text, size, width, style, ligatures]);
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={text}>
      <Svg width={width} height={Math.max(1, layout.height)}><Path d={path} fill={INK} /></Svg>
    </View>
  );
}

export function FontsScreen({ fonts }: { fonts: Fonts }) {
  const [name, setName] = useState<"Literata" | "Inter">("Literata");
  const [style, setStyle] = useState<keyof typeof STYLE_NAMES>("Lecture");
  const [ligatures, setLigatures] = useState(true);
  const [size, setSize] = useState(34);
  const [text, setText] = useState("Affiner l’œuvre : fluide, efficace, où ça ?");
  const [width, setWidth] = useState(0);
  const font = name === "Literata" ? fonts.literata : fonts.inter;
  const missing = font.missing(text);
  const merged = useMemo(() => {
    const line = layoutText(font, text, { size, style: STYLES.reading, ligatures }).lines.flatMap((l) => l.glyphs);
    return [...new Set(line.filter((g) => /^\p{L}{2,}$/u.test(text.slice(g.start, g.end).normalize("NFC"))).map((g) => text.slice(g.start, g.end)))];
  }, [font, text, size, ligatures]);
  return (
    <>
      <Title>Texte dessiné par Sinus</Title>
      <View style={{ backgroundColor: "#fff", borderRadius: 12, padding: 14 }}>
        <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
          {width > 0 && <SinusText font={font} text={text} size={size} width={width} style={STYLE_NAMES[style]} ligatures={ligatures} />}
        </View>
      </View>
      <TextInput value={text} onChangeText={setText} maxLength={200} multiline accessibilityLabel="Votre texte" style={{ backgroundColor: "#fff", borderWidth: 1, borderColor: "#8a929c", borderRadius: 12, padding: 12, fontSize: 16, color: INK }} />
      <Choice label="Police" options={["Literata", "Inter"]} value={name} onChange={setName} />
      <Choice label="Style" options={Object.keys(STYLE_NAMES) as (keyof typeof STYLE_NAMES)[]} value={style} onChange={setStyle} />
      <Toggle label="Ligatures" value={ligatures} onChange={setLigatures} />
      <Slider label="Taille" value={size} min={14} max={72} step={2} onChange={setSize} />
      <Note>{merged.length ? `Lettres fondues en un seul dessin : ${merged.join(", ")}.` : "Aucune ligature dans ce texte avec ces réglages."}</Note>
      {name === "Inter" && <Note>La version d’Inter fournie ne contient pas de ligature de ce type.</Note>}
      {missing.length > 0 && <Note>{`Caractères absents de cette police : ${missing.join(" ")}`}</Note>}
    </>
  );
}
