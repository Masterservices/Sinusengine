import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { boundsOf } from "@sinus/shape";
import type { Polyline } from "@sinus/shape";
import { FONTS, openFont } from "../../../tools/open-font.ts";
import { random } from "../../core/test/helpers.ts";
import { GlyphOutlines, layoutText, layoutToSvg, SinusFont, STYLES } from "../src/index.ts";
import type { LayoutOptions, StyleName, TextLayout } from "../src/index.ts";

const load = (id: string) => readFileSync(new URL(`../../../fonts/${id}.snf`, import.meta.url));
const fonts = FONTS.map((f) => ({ ...f, sinus: new SinusFont(load(f.id)), ...openFont(f.file) }));
const font = fonts[0]!.sinus;
const near = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} au lieu de ${b}`);
const plain = { ...STYLES.reading, letterSpacing: 0 };
const layout = (text: string, options: Partial<LayoutOptions> = {}) => layoutText(font, text, { size: 20, style: plain, ...options });
const shown = (l: TextLayout) => l.lines.map((line) => l.text.slice(line.start, line.end));
const FRENCH = "Où ça ? L’élève naïf goûte « l’œuf » à Noël : 12 345,67 €… Voilà !";

test("le français est couvert, les caractères absents sont signalés", () => {
  for (const { sinus } of fonts) {
    assert.deepEqual(sinus.missing("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŒÆàâäçéèêëîïôöùûüÿœæ0123456789.,;:!?…'’\"«»“”()[]{}-–—/%€&@#*+=°§<>" + FRENCH), []);
    assert.deepEqual(sinus.missing("a漢\u202f\n"), ["漢"]);
  }
});

test("chasses et crénage sont ceux de la police", () => {
  for (const { sinus, font: source } of fonts) {
    const text = "AVToLTYe.,’é-«»fWcoœ1/ ";
    for (const a of text) {
      const [id, original] = [sinus.find(a.codePointAt(0)!)!, source.charToGlyph(a)];
      assert.equal(sinus.advance(id), original.advanceWidth);
      for (const b of text) {
        assert.equal(sinus.kerning(id, sinus.find(b.codePointAt(0)!)!), Math.round(source.getKerningValue(original, source.charToGlyph(b))), a + b);
      }
    }
  }
});

test("un glyphe a une boîte, des ancres et des métriques", () => {
  const { metrics } = font;
  const at = (c: string) => font.glyph(font.find(c.codePointAt(0)!)!);
  near(-at("H").bounds!.minY, metrics.capHeight, metrics.unitsPerEm / 200);
  near(-at("x").bounds!.minY, metrics.xHeight, metrics.unitsPerEm / 50);
  assert.ok(at("é").anchors.top[1] < at("e").anchors.top[1]);
  assert.ok(at("p").anchors.bottom[1] > 0);
  assert.deepEqual(at("H").anchors.end, [at("H").advance, 0]);
  assert.equal(at(" ").bounds, null);
  assert.match(metrics.license, /Literata Project Authors.*Open Font License/);
});

test("le texte n'est jamais modifié : chaque ligne et chaque glyphe pointe vers l'original", () => {
  const text = `${FRENCH}\n\nE\u0301te\u0301 a\u00adb\r\n漢字 😀\tfin `;
  for (const width of [30, 80, 200, Infinity]) {
    for (const align of ["start", "center", "end", "justify"] as const) {
      const l = layout(text, { width, align });
      assert.equal(l.text, text);
      assert.equal(shown(l).join(""), text);
      for (const line of l.lines) {
        for (const g of line.glyphs) assert.ok(g.start >= line.start && g.end <= line.end && g.end > g.start);
      }
    }
  }
});

test("accent composé ou combinant : même glyphe", () => {
  const [a, b] = [layout("é"), layout("e\u0301")];
  assert.equal(a.lines[0]!.glyphs[0]!.glyph, b.lines[0]!.glyphs[0]!.glyph);
  assert.deepEqual([b.lines[0]!.glyphs[0]!.start, b.lines[0]!.glyphs[0]!.end], [0, 2]);
});

test("les lignes tiennent dans la colonne et coupent au bon endroit", () => {
  const text = "Le soleil se lève sur la mer. ".repeat(8);
  const l = layout(text, { width: 150 });
  assert.ok(l.lines.length > 5);
  for (const line of l.lines) assert.ok(line.width <= 150 + 1e-6);
  assert.ok(shown(l).slice(0, -1).every((s) => s.endsWith(" ")));
  l.lines.forEach((line, i) => i && near(line.y - l.lines[i - 1]!.y, 20 * plain.lineHeight));
  assert.deepEqual(shown(layout("abc def", { width: 1 })), ["a", "b", "c ", "d", "e", "f"]);
});

test("ponctuation française : jamais de signe seul en début de ligne", () => {
  for (let width = 120; width < 400; width += 3) {
    for (const line of shown(layout("Est-ce vrai ? Oui ! Il dit : « bonjour » ; puis 50 % et 10\u00a0€.", { width }))) {
      assert.doesNotMatch(line, /^[?!:;»%€]/);
    }
  }
});

test("trait d'union conditionnel : visible seulement à la coupure", () => {
  const hyphen = font.find(0x2d);
  const has = (l: TextLayout, i: number) => l.lines[i]!.glyphs.some((g) => g.glyph === hyphen);
  assert.equal(has(layout("typo\u00adgraphie"), 0), false);
  const cut = layout("typo\u00adgraphie", { width: 75 });
  assert.equal(cut.lines.length, 2);
  assert.ok(has(cut, 0) && !has(cut, 1) && cut.lines[0]!.width <= 75);
  assert.equal(has(layout("fin\u00ad"), 0), false);
});

test("alignements", () => {
  const text = "Le soleil se lève sur la mer. ".repeat(5).trim();
  const l = layout(text, { width: 170, align: "justify" });
  l.lines.slice(0, -1).forEach((line) => near(line.width, 170, 1e-6));
  assert.ok(l.lines.at(-1)!.width < 169);
  const right = layout("mer", { width: 100, align: "end" }).lines[0]!;
  near(right.glyphs.at(-1)!.x + right.glyphs.at(-1)!.advance, 100, 1e-6);
});

test("texte vide et retours à la ligne", () => {
  assert.equal(layout("").lines.length, 1);
  assert.equal(layout("a\n\nb").lines.length, 3);
  assert.equal(layout("a\n").lines.length, 2);
  assert.throws(() => layout("a", { size: 0 }), RangeError);
});

const letters = [..."aegkORS&é8"].map((c) => font.find(c.codePointAt(0)!)!);
const gap = (a: readonly Polyline[], b: readonly Polyline[]) =>
  Math.max(...a.flatMap((line, i) => line.map((p, k) => Math.hypot(p[0] - b[i]![k]![0], p[1] - b[i]![k]![1]))));

test("chaque style garde les proportions des lettres", () => {
  const exact = new GlyphOutlines(font, STYLES.reading);
  for (const name of Object.keys(STYLES) as StyleName[]) {
    const { slant } = STYLES[name];
    const styled = new GlyphOutlines(font, STYLES[name]);
    for (const id of letters) {
      const [a, b] = [boundsOf(exact.get(id))!, boundsOf(styled.get(id, 1))!];
      const lean = Math.abs(slant) * Math.max(-a.minY, a.maxY);
      near(a.minY, b.minY, 0.05);
      near(a.maxY, b.maxY, 0.05);
      near(a.minX, b.minX, 0.05 + lean);
      near(a.maxX, b.maxX, 0.05 + lean);
    }
  }
});

test("aucun style ne bouche ni ne vide une lettre", () => {
  const area = (lines: readonly Polyline[]) =>
    Math.abs(lines.reduce((sum, l) => sum + l.reduce((s, p, i) => s + (p[0] * l[(i + 1) % l.length]![1] - l[(i + 1) % l.length]![0] * p[1]) / 2, 0), 0));
  for (const { sinus } of fonts) {
    const exact = new GlyphOutlines(sinus, STYLES.reading);
    for (const name of Object.keys(STYLES) as StyleName[]) {
      const styled = new GlyphOutlines(sinus, STYLES[name]);
      for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789éàçœ&") {
        const id = sinus.find(c.codePointAt(0)!)!;
        const ratio = area(styled.get(id)) / area(exact.get(id));
        assert.ok(Math.abs(ratio - 1) < 0.15, `${sinus.metrics.name} ${name} ${c} : ${ratio.toFixed(2)}`);
      }
    }
  }
});

test("l'animation est continue, bornée et déterministe", () => {
  const { undulation } = STYLES.natural;
  const outlines = new GlyphOutlines(font, STYLES.natural);
  const still = new GlyphOutlines(font, { ...STYLES.natural, undulation: { ...undulation, amplitude: 0 } });
  const step = 0.1;
  for (const id of letters) {
    for (let phase = 0; phase < 6.4; phase += step) {
      const [a, b] = [outlines.withPhase(phase).get(id), outlines.withPhase(phase + step).get(id)];
      assert.ok(gap(a, b) <= undulation.amplitude * step * Math.SQRT2 + 1e-12);
      assert.ok(gap(a, still.get(id)) <= undulation.amplitude * Math.SQRT2 + 1e-12);
    }
    assert.ok(gap(outlines.withPhase(0).get(id), outlines.withPhase(2 * Math.PI).get(id)) < 1e-12);
    assert.deepEqual(outlines.withPhase(1).get(id), outlines.withPhase(1).get(id));
  }
});

test("une ondulation qui abîmerait les lettres est refusée", () => {
  const wild = { ...STYLES.natural, undulation: { amplitude: 0.1, frequency: 2, phase: 0 } };
  assert.throws(() => new GlyphOutlines(font, wild), /trop forte/);
  assert.throws(() => layout("a", { style: { ...plain, slant: NaN } }), RangeError);
});

test("l'export SVG garde le texte et l'échappe", () => {
  const svg = layoutToSvg(layout("a<b & c"), new GlyphOutlines(font, plain));
  assert.match(svg, /<title>a&#60;b &#38; c<\/title>/);
  assert.ok(!/NaN|Infinity/.test(svg));
});

test("une police abîmée lève une RangeError", () => {
  const good = load("literata");
  const next = random(40);
  for (let i = 0; i < 60; i++) assert.throws(() => new SinusFont(good.subarray(0, Math.floor(next() * good.length))), RangeError);
  for (let i = 0; i < 150; i++) {
    const bad = Uint8Array.from(good);
    for (let k = 0; k < 20; k++) bad[Math.floor(next() * bad.length)] = Math.floor(next() * 256);
    try {
      const f = new SinusFont(bad);
      for (let id = 0; id < Math.min(20, f.size); id++) f.glyph(id);
    } catch (error) {
      assert.ok(error instanceof RangeError, String(error));
    }
  }
});

const covered = (text: string, options: Partial<LayoutOptions> = {}) => {
  const l = layout(text, options);
  return l.lines.flatMap((line) => line.glyphs.map((g) => text.slice(g.start, g.end)));
};

test("ligatures : un seul dessin, texte intact", () => {
  assert.deepEqual(covered("Thé fin, efficace, à flot"), ["Th", "é", " ", "fi", "n", ",", " ", "e", "ffi", "c", "a", "c", "e", ",", " ", "à", " ", "fl", "o", "t"]);
  const l = layout("office");
  assert.equal(l.text, "office");
  assert.equal(l.lines[0]!.glyphs.length, 4);
  assert.ok(l.lines[0]!.glyphs[1]!.glyph !== layout("ffl").lines[0]!.glyphs[0]!.glyph);
  assert.deepEqual(font.missing("ﬁ"), ["ﬁ"]); // le caractère U+FB01, lui, n'est pas remplacé
});

test("ligatures : jamais quand les lettres sont écartées, sauf demande", () => {
  assert.deepEqual(covered("fi", { style: STYLES.reading }), ["f", "i"]);
  assert.deepEqual(covered("fi", { style: STYLES.reading, ligatures: true }), ["fi"]);
  assert.deepEqual(covered("fi", { ligatures: false }), ["f", "i"]);
  assert.equal(layoutText(fonts[1]!.sinus, "fi", { size: 20, style: plain }).lines[0]!.glyphs.length, 2);
});

test("ligatures : accents, signes invisibles et coupures sont respectés", () => {
  assert.deepEqual(covered("f\u200ci").filter((c) => c !== "\u200c"), ["f", "i"]);
  assert.deepEqual(covered("f\u00adi"), ["f", "i"]);
  assert.deepEqual(covered("fi\u0301"), covered("fí").map((c) => c.normalize("NFD")));
  assert.deepEqual(covered("fi\u0323")[0], "f");
  assert.deepEqual(covered("f\ni"), ["f", "i"]);
  for (let width = 5; width < 120; width += 5) {
    const l = layout("affluent efficace", { width });
    assert.equal(shown(l).join(""), "affluent efficace");
  }
});

test("une police sans ligature reste en version 1", () => {
  assert.equal(load("literata")[3], 2);
  assert.equal(load("inter")[3], 1);
});
