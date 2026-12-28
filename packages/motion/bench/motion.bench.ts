/* `npm run bench:motion` : coût d'une image animée, sans le dessin. */
import { ellipse, exactShape, layerLines, polygon } from "@sinus/shape";
import type { Deformation, Layer } from "@sinus/shape";
import { HEIGHT, scene, WIDTH } from "../../../apps/motion/src/scene.ts";
import { poseAt } from "../src/index.ts";

function average(run: (i: number) => void): number {
  for (let i = 0; i < 300; i++) run(i);
  const start = performance.now();
  let count = 0;
  while (performance.now() - start < 700) run(count++);
  return (performance.now() - start) / count;
}
const row = (name: string, ms: number, note = "") => console.log(`| ${name} | ${ms < 0.1 ? `${(ms * 1000).toFixed(1)} µs` : `${ms.toFixed(2)} ms`} | ${note} |`);
const points = (layers: readonly Layer[]) => layers.reduce((n, l) => n + layerLines(l, { tolerance: 0.2 }).reduce((m, line) => m + line.length, 0), 0);

console.log(`Node ${process.version}, tolérance de 0,2 unité.\n\n| Calcul | Durée | Points |\n|---|---:|---:|`);
row("Pose complète, une onde de déformation", average((i) => poseAt({
  x: { waves: [{ frequency: 1, amplitude: 1, phase: 0 }] }, rotation: { waves: [], slope: 1 },
  deformation: { x: [], y: [{ frequency: [0.01, 0], amplitude: 3, phase: 0, rate: 1 }] },
}, i * 0.016)));
const waves: Deformation = { x: [{ frequency: [0, 0.01], amplitude: 4, phase: 0 }], y: [{ frequency: [0.01, 0], amplitude: 4, phase: 1 }] };
const square: Layer = { shape: exactShape([polygon([[0, 0], [400, 0], [400, 400], [0, 400]])]), deformation: waves };
row("Carré de 400 unités, deux ondes", average(() => layerLines(square, { tolerance: 0.2 })), String(points([square])));
const crowd: Layer[] = Array.from({ length: 200 }, (_, i) => ({ shape: ellipse([i * 4, 100], 20), deformation: waves }));
row("200 ellipses, deux ondes", average(() => crowd.forEach((l) => layerLines(l, { tolerance: 0.2 }))), String(points(crowd)));
row(`Scène de démonstration (${WIDTH} × ${HEIGHT}, 10 calques)`, average((i) => scene(i * 0.016).forEach((l) => layerLines(l, { tolerance: 0.2 }))), String(points(scene(0))));
