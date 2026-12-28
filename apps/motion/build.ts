/* `npm run motion` : produit apps/motion/dist/index.html, une page autonome. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "esbuild";

const file = (path: string) => new URL(path, import.meta.url).pathname;
const result = await build({
  entryPoints: [file("src/main.ts")],
  bundle: true,
  write: false,
  target: "es2022",
  format: "iife",
  conditions: ["source"],
  charset: "utf8",
});
const page = readFileSync(file("src/index.html"), "utf8")
  .replace("/*SCRIPT*/", () => result.outputFiles[0]!.text.replaceAll("</script", "<\\/script"));
mkdirSync(file("dist"), { recursive: true });
writeFileSync(file("dist/index.html"), page);
console.log(`apps/motion/dist/index.html : ${Math.round(page.length / 1024)} Ko`);
