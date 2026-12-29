/* Écrit les sept scènes de la démonstration dans <dossier>, comme elles sont envoyées au téléphone. Usage : voir README.md. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { SinusFont } from "@masterservices/sinusengine/typography";
import { LONG_NAMES } from "../../../src/longTexts";
import { SCENE_NAMES } from "../../../src/methods";
import { nativeScene } from "../../../src/nativeScene";

const [folder, fontFolder] = process.argv.slice(2) as [string, string];
mkdirSync(folder, { recursive: true });
const font = (name: string) => new SinusFont(readFileSync(`${fontFolder}/${name}.snf`));
const fonts = { literata: font("literata"), inter: font("inter") };
const times = [0, 0.7, 2.3, ...Array.from({ length: 60 }, (_, i) => i * 0.0171 + 3)];
[...SCENE_NAMES, ...LONG_NAMES].forEach((name, i) => {
  const { data, params } = nativeScene(name, fonts);
  for (const [kind, values] of Object.entries({ ...data, params: Float64Array.from(times.flatMap(params)) })) {
    writeFileSync(`${folder}/${i}.${kind}`, new Uint8Array(values.buffer, values.byteOffset, values.byteLength));
  }
});
