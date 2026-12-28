import { animateLayer } from "@sinus/motion";
import type { Motion, TravellingWave } from "@sinus/motion";
import { arc, ellipse, exactShape, polygon } from "@sinus/shape";
import type { Layer, PathContour, Point, WaveShape } from "@sinus/shape";

export const WIDTH = 800;
export const HEIGHT = 450;
const TAU = 2 * Math.PI;

const flat = (...points: Point[]): WaveShape => exactShape([polygon(points)]);
const sea = (top: number) => flat([-60, top], [WIDTH + 60, top], [WIDTH + 60, HEIGHT + 60], [-60, HEIGHT + 60]);
const rays = flat(...Array.from({ length: 32 }, (_, i): Point => {
  const radius = i % 2 ? 62 : 86;
  return [radius * Math.cos((TAU * i) / 32), radius * Math.sin((TAU * i) / 32)];
}));
// Coque : un pont droit et un ventre en arc, aux angles nets.
const belly = arc([0, 0], 110, 58, 0, Math.PI);
const hull: PathContour = { ...belly, closed: true };

/** Houle au premier plan. Le bateau utilise les mêmes nombres : il suit donc exactement la mer. */
const BOAT = 400;
const swell = (height: number): TravellingWave => ({ frequency: [1 / 420, 0], amplitude: 16 * height, phase: 0, rate: -0.22 });
const ripple = (height: number): TravellingWave => ({ frequency: [1 / 130, 0], amplitude: 4 * height, phase: 1, rate: -0.5 });

/** La scène à l'instant `t`, en secondes. Ne dépend que de `t` et de la hauteur des vagues. */
export function scene(t: number, height = 1): Layer[] {
  const w = swell(height);
  const phase = w.phase + TAU * w.frequency[0] * BOAT;
  const ride: Motion = {
    x: BOAT,
    y: { offset: 288, waves: [{ frequency: w.rate, amplitude: w.amplitude, phase }] },
    // La pente de l'onde est sa dérivée : un quart de cycle d'avance.
    rotation: { waves: [{ frequency: w.rate, amplitude: w.amplitude * TAU * w.frequency[0], phase: phase + TAU / 4 }] },
  };
  const flutter: Motion = {
    deformation: { x: [], y: [{ frequency: [1 / 70, 0], amplitude: 5, phase: 0, rate: -0.9 }, { frequency: [1 / 31, 1 / 90], amplitude: 1.2, phase: 2, rate: -1.6 }] },
  };
  const moving = (waves: TravellingWave[]): Motion => ({ deformation: { x: [], y: waves } });
  return [
    { shape: flat([0, 0], [WIDTH, 0], [WIDTH, HEIGHT], [0, HEIGHT]), fill: "#f7d9a8" },
    animateLayer({ shape: rays, fill: "#ee9b3a" }, [{ x: 640, y: 110, rotation: { waves: [], slope: TAU / 40 } }], t),
    { shape: ellipse([640, 110], 52), fill: "#e4572e" },
    animateLayer({ shape: sea(290), fill: "#5fa8a3" }, [moving([{ frequency: [1 / 260, 0], amplitude: 9 * height, phase: 2, rate: 0.12 }])], t),
    animateLayer({ shape: flat([-3, 2], [3, 2], [3, -190], [-3, -190]), fill: "#3b2a26" }, [ride], t),
    animateLayer({ shape: flat([10, -20], [88, -20], [10, -150]), fill: "#fff8ec" }, [ride], t),
    animateLayer({ shape: flat([-10, -20], [-66, -20], [-10, -125]), fill: "#fbe6c8" }, [ride], t),
    animateLayer({ shape: flat([2, -190], [66, -178], [2, -160]), fill: "#e4572e" }, [flutter, ride], t),
    animateLayer({ shape: exactShape([hull]), fill: "#8c2f1b" }, [ride], t),
    animateLayer({ shape: sea(325), fill: "#1f6f78" }, [moving([w, ripple(height)])], t),
  ];
}
