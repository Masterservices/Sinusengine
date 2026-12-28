/*
 * node tools/probe.ts : ajoute un chronomètre à react-native-svg, dans apps/mobile/node_modules, avant de compiler l'APK d'essai.
 * Il relève la lecture du texte, la création des objets et le dessin. Aucune instruction d'origine n'est changée ni retirée.
 */
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { APP } from "./mobile.ts";

const root = join(APP, "node_modules/react-native-svg");
assert.equal(JSON.parse(readFileSync(join(root, "package.json"), "utf8")).version, "15.16.0", "vérifier les points de mesure avant de changer de version");
const folder = join(root, "android/src/main/java/com/horcrux/svg");

function patch(file: string, changes: [from: string, to: string][]): void {
  const path = join(folder, file);
  let code = readFileSync(path, "utf8");
  if (code.includes("SinusProbe")) return;
  for (const [from, to] of changes) {
    assert.equal(code.split(from).length, 2, `${file} : passage introuvable`);
    code = code.replace(from, () => to);
  }
  writeFileSync(path, code);
}

writeFileSync(join(folder, "SinusProbe.java"), `package com.horcrux.svg;

import java.util.ArrayList;
import java.util.List;

/** Ajouté par tools/probe.ts. */
public final class SinusProbe {
  /** Depuis le début de l'image, en ns : lecture du texte, objets. Fil d'affichage seulement. */
  public static final long[] totals = new long[2];
  private static final ArrayList<Double> drawings = new ArrayList<>();

  static synchronized void drawn(long from) {
    drawings.add((System.nanoTime() - from) / 1e6);
  }

  public static synchronized List<Double> takeDrawings() {
    ArrayList<Double> all = new ArrayList<>(drawings);
    drawings.clear();
    return all;
  }
}
`);
patch("PathView.java", [
  ["    mPath = PathParser.parse(d);\n", "    long sinusStart = System.nanoTime();\n    mPath = PathParser.parse(d);\n    long sinusRead = System.nanoTime();\n"],
  ["    invalidate();\n", "    SinusProbe.totals[0] += sinusRead - sinusStart;\n    SinusProbe.totals[1] += System.nanoTime() - sinusRead;\n    invalidate();\n"],
]);
patch("SvgView.java", [["      mBitmap = drawOutput();\n", "      long sinusStart = System.nanoTime();\n      mBitmap = drawOutput();\n      SinusProbe.drawn(sinusStart);\n"]]);
console.log("Chronomètre ajouté à react-native-svg");
