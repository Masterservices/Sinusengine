import { CanvasTextRenderer, GlyphOutlines, layoutText, MAX_SHEAR, SinusFont, STYLES } from "@sinus/typography";
import type { StyleName, TextStyle } from "@sinus/typography";
import interData from "../../../fonts/inter.snf";
import literataData from "../../../fonts/literata.snf";

const NAMES: Record<StyleName, string> = {
  reading: "Lecture", natural: "Naturel", geometric: "Géométrique", calligraphic: "Calligraphique", simplified: "Simplifié",
};
const SAMPLE = `L’année 1866 fut marquée par un événement bizarre, un phénomène inexpliqué et inexplicable que personne n’a sans doute oublié.

Chaque lettre de cette page est calculée à partir d’ondes. Le texte, lui, reste intact : changer de style ne change aucun caractère. Où s’arrête la forme, où commence la musique ? « Regardez de près », dit l’œil ; les courbes du « a », du « g » et du « é » gardent leurs angles nets.

Prix : 12 345,67 €. Rendez-vous à 18 h 30, près du vieux château, avec Zoé, Loïc et Noël !`;

const data = { literata: literataData, inter: interData };
type FontId = keyof typeof data;
const fonts = { literata: new SinusFont(data.literata), inter: new SinusFont(data.inter) };
const byId = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
const input = (id: string) => byId<HTMLInputElement>(id);
const still = matchMedia("(prefers-reduced-motion: reduce)");
let measuring = false;

/** Ajuste la résolution du canvas à l'écran ; rend un contexte réglé en pixels CSS. */
function prepare(canvas: HTMLCanvasElement, height?: number): CanvasRenderingContext2D {
  const ratio = devicePixelRatio || 1;
  if (height !== undefined) canvas.style.height = `${height}px`;
  const [w, h] = [Math.round(canvas.clientWidth * ratio), Math.round(canvas.clientHeight * ratio)];
  if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
  const context = canvas.getContext("2d")!;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, w, h);
  context.scale(ratio, ratio);
  context.fillStyle = getComputedStyle(canvas).color;
  return context;
}

/* Le mot en grand */
const FREQUENCY = 1.1;
const MAX_AMPLITUDE = (MAX_SHEAR / (2 * Math.PI * FREQUENCY)) * 0.6;
const word = byId<HTMLCanvasElement>("word");
let hero = new GlyphOutlines(fonts.literata, STYLES.reading);
let phase = 0;

function heroStyle(): TextStyle {
  const strength = Number(input("wave").value) / 100;
  const harmonics = Number(input("harmonics").value);
  return {
    ...STYLES.reading,
    harmonics,
    undulation: strength ? { amplitude: MAX_AMPLITUDE * strength, frequency: FREQUENCY, phase: 0 } : null,
  };
}

function drawWord(): void {
  const text = input("text").value || " ";
  const outlines = hero.withPhase(phase);
  const context = prepare(word);
  const [w, h] = [word.clientWidth, word.clientHeight];
  const style = { ...outlines.style, lineHeight: 1 };
  const unit = layoutText(hero.font, text, { size: 100, style }).width;
  const size = Math.min(h * 0.86, unit ? (96 * w) / unit : h);
  const layout = layoutText(hero.font, text, { size, style });
  new CanvasTextRenderer(outlines).draw(context, layout, (w - layout.width) / 2, (h - layout.height) / 2);
}

function updateWord(): void {
  hero = new GlyphOutlines(fonts.literata, heroStyle());
  byId("harmonicsOut").textContent = input("harmonics").value;
  byId("waveOut").textContent = `${input("wave").value} %`;
  word.setAttribute("aria-label", input("text").value);
  drawWord();
}

let last = 0;
let onScreen = true;
function frame(now: number): void {
  const moving = input("animate").checked && hero.style.undulation && onScreen && !measuring;
  if (moving) {
    phase = (phase + Math.min(100, now - last) * 0.002) % (2 * Math.PI);
    drawWord();
  }
  last = now;
  requestAnimationFrame(frame);
}

/* Le texte à lire */
const page = byId<HTMLCanvasElement>("page");
const renderers = new Map<string, CanvasTextRenderer>();
const choice = () => ({ font: byId<HTMLSelectElement>("font").value as FontId, style: byId<HTMLSelectElement>("style").value as StyleName });

function drawPage(): void {
  const { font, style } = choice();
  const key = `${font} ${style}`;
  let renderer = renderers.get(key);
  if (!renderer) renderers.set(key, (renderer = new CanvasTextRenderer(new GlyphOutlines(fonts[font], STYLES[style]))));
  const text = byId<HTMLTextAreaElement>("body").value;
  const size = Number(input("size").value);
  byId("sizeOut").textContent = `${size} px`;
  const width = Math.min(page.clientWidth, size * 32);
  const align = byId<HTMLSelectElement>("align").value as "start" | "justify";
  const layout = layoutText(fonts[font], text, { size, width, align, style: STYLES[style] });
  renderer.draw(prepare(page, layout.height), layout, (page.clientWidth - width) / 2);
  page.setAttribute("aria-label", text);
  const missing = fonts[font].missing(text);
  byId("missing").textContent = missing.length ? `Caractères absents de cette police : ${missing.slice(0, 20).join(" ")}` : "";
}

/* Mesures */
const pause = () => new Promise((done) => setTimeout(done, 30));

/** Durée moyenne d'un appel. On répète assez longtemps pour les horloges imprécises des téléphones. */
async function average(run: () => void): Promise<number> {
  run();
  await pause();
  const start = performance.now();
  let count = 0;
  while (performance.now() - start < 400) {
    run();
    count++;
  }
  return (performance.now() - start) / count;
}

async function measure(): Promise<[string, number][]> {
  const style = STYLES.reading;
  const text = SAMPLE.repeat(4).slice(0, 2000);
  const font = fonts.literata;
  const width = Math.min(600, document.documentElement.clientWidth - 32);
  const options = { size: 18, width, style };
  const layout = layoutText(font, text, options);
  const canvas = document.createElement("canvas");
  const ratio = devicePixelRatio || 1;
  [canvas.width, canvas.height] = [Math.round(width * ratio), Math.round(Math.min(900, layout.height) * ratio)];
  const context = canvas.getContext("2d")!;
  context.scale(ratio, ratio);
  const paint = (renderer: CanvasTextRenderer) => {
    context.clearRect(0, 0, width, 900);
    renderer.draw(context, layout);
    context.getImageData(0, 0, 1, 1); // attend la fin réelle du dessin
  };
  const ready = new CanvasTextRenderer(new GlyphOutlines(font, style));
  const waving = new GlyphOutlines(font, STYLES.natural);
  layout.lines.forEach((l) => l.glyphs.forEach((g) => waving.get(g.glyph, 0, 0.0015)));
  let turn = 0;
  const results: [string, number][] = [];
  const add = async (name: string, run: () => void) => results.push([name, await average(run)]);
  await add("ouvrir la police et préparer les lettres", () => {
    const fresh = new GlyphOutlines(new SinusFont(data.literata), style);
    layout.lines.forEach((l) => l.glyphs.forEach((g) => fresh.get(g.glyph, 0, 0.0015)));
  });
  await add("mettre en page 2 000 caractères", () => layoutText(font, text, options));
  await add("dessiner ces 2 000 caractères", () => paint(ready));
  await add("une image animée de 2 000 caractères", () => paint(new CanvasTextRenderer(waving.withPhase((turn += 0.1)))));
  return results;
}

let report = "";
byId("run").addEventListener("click", async () => {
  const button = byId<HTMLButtonElement>("run");
  button.disabled = measuring = true;
  byId("status").textContent = "Mesure en cours…";
  await pause();
  try {
    const results = await measure();
    byId("results").replaceChildren(...results.map(([name, ms]) => {
      const item = document.createElement("li");
      const value = document.createElement("b");
      value.textContent = `${ms.toLocaleString("fr", { maximumFractionDigits: ms < 10 ? 1 : 0 })} ms`;
      item.append(value, name);
      return item;
    }));
    report = [...results.map(([name, ms]) => `${name} : ${ms.toFixed(2)} ms`), `écran : ${innerWidth}×${innerHeight} à ${devicePixelRatio}`, navigator.userAgent].join("\n");
    byId("copy").hidden = false;
    byId("status").textContent = "Pour rester fluide à 60 images par seconde, une image animée doit prendre moins de 16 ms.";
  } catch (error) {
    byId("status").textContent = `La mesure a échoué : ${error instanceof Error ? error.message : error}`;
  } finally {
    button.disabled = measuring = false;
  }
});
byId("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(report);
    byId("status").textContent = "Résultats copiés.";
  } catch {
    byId("status").textContent = report;
  }
});

/* Départ */
byId("style").replaceChildren(...(Object.keys(STYLES) as StyleName[]).map((s) => new Option(NAMES[s], s)));
byId<HTMLTextAreaElement>("body").value = SAMPLE;
if (still.matches) input("animate").checked = false;
for (const id of ["text", "harmonics", "wave"]) byId(id).addEventListener("input", updateWord);
for (const id of ["style", "font", "size", "align", "body"]) byId(id).addEventListener("input", drawPage);
const redraw = () => { drawWord(); drawPage(); };

/* Une page publiée se recharge à chaque nouvelle version : on garde les réglages. */
type Fields = Record<string, string | boolean>;
interface Hot {
  data?: Fields;
  snapshot?(save: () => Fields): void;
  ready?(start: (saved?: Fields) => void): void;
}
const FIELDS = ["text", "harmonics", "wave", "animate", "style", "font", "size", "align", "body"];
const hot = (globalThis as { claude?: { hot?: Hot } }).claude?.hot;
hot?.snapshot?.(() => Object.fromEntries(FIELDS.map((id) => [id, id === "animate" ? input(id).checked : input(id).value])));
const start = (saved?: Fields) => {
  for (const id of FIELDS) {
    const value = saved?.[id];
    if (typeof value === "boolean") input(id).checked = value;
    else if (typeof value === "string") input(id).value = value;
  }
  updateWord();
  drawPage();
  requestAnimationFrame(frame);
};
if (hot?.ready) hot.ready(start);
else start(hot?.data);

let width = innerWidth;
addEventListener("resize", () => { if (innerWidth !== width) { width = innerWidth; redraw(); } });
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redraw);
const themes = new MutationObserver(redraw);
themes.observe(document.documentElement, { attributeFilter: ["data-theme"] });
const visibility = new IntersectionObserver(([entry]) => { onScreen = entry!.isIntersecting; });
visibility.observe(word);
