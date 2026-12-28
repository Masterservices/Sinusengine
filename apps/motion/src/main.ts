import { layerLines } from "@sinus/shape";
import type { Layer } from "@sinus/shape";
import { HEIGHT, scene, WIDTH } from "./scene.ts";

const byId = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;
const canvas = byId<HTMLCanvasElement>("scene");
const [time, height, play] = [byId<HTMLInputElement>("time"), byId<HTMLInputElement>("height"), byId<HTMLButtonElement>("play")];
const END = Number(time.max);
let playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
let now = 0;

function paint(context: CanvasRenderingContext2D, layer: Layer, scale: number): void {
  context.beginPath();
  for (const line of layerLines(layer, { tolerance: 0.2 / scale })) {
    line.forEach((p, i) => (i ? context.lineTo(p[0], p[1]) : context.moveTo(p[0], p[1])));
    context.closePath();
  }
  context.fillStyle = layer.fill!;
  context.fill();
}

function draw(): void {
  const width = Math.round(canvas.clientWidth * (devicePixelRatio || 1));
  const rows = Math.round((width * HEIGHT) / WIDTH);
  if (canvas.width !== width || canvas.height !== rows) [canvas.width, canvas.height] = [width, rows];
  const context = canvas.getContext("2d")!;
  const scale = width / WIDTH;
  context.setTransform(scale, 0, 0, scale, 0, 0);
  for (const layer of scene(now, Number(height.value) / 100)) paint(context, layer, scale);
  time.value = String(now);
  byId("timeOut").textContent = `${now.toFixed(1).replace(".", ",")} s`;
  byId("heightOut").textContent = `${height.value} %`;
  play.textContent = playing ? "Pause" : "Lire";
}

let last: number | undefined;
function frame(at: number): void {
  if (!playing) { last = undefined; return; }
  if (last !== undefined) now = (now + Math.min(100, at - last) / 1000) % END;
  last = at;
  draw();
  requestAnimationFrame(frame);
}

play.addEventListener("click", () => { playing = !playing; draw(); if (playing) requestAnimationFrame(frame); });
time.addEventListener("input", () => { playing = false; now = Number(time.value); draw(); });
height.addEventListener("input", draw);
addEventListener("resize", draw);
draw();
if (playing) requestAnimationFrame(frame);
