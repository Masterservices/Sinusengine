# API de `@sinus/core`

```ts
import { analyze, encodeCompact, deserialize, sample } from "@sinus/core";

const signal = { waves: [{ frequency: 2, amplitude: 1, phase: 0 }], offset: 0.5 };
sample(signal, 0.125); // 1.5

const { bytes, maxError } = encodeCompact(signal, { tolerance: 0.001 });
deserialize(bytes); // le même signal, à maxError près
```

Un signal peut porter des `metadata` : un objet JSON simple, sans effet sur la courbe.

`frequency` est en cycles par unité de t, `phase` en radians.

## Calcul

| Fonction | Effet |
|---|---|
| `wave(t, f, a, p)` | `a · sin(2πft + p)` |
| `sample(signal, t)` | Valeur à l'instant t |
| `sampleRange(signal, { start, step, count })` | Valeurs à intervalles réguliers, plus rapide |
| `analyze(samples, { period, harmonics })` | Ondes d'une période échantillonnée régulièrement |

## Opérations

| Fonction | Effet |
|---|---|
| `compose(signals)` | Somme. Ne garde pas les métadonnées ; les autres opérations les gardent |
| `transform(signal, { gain, timeScale, timeShift, phaseShift, offset })` | `gain · s(timeScale · t + timeShift) + offset` |
| `canonicalize(signal)` | Même courbe, écriture unique et triée |
| `normalize(signal, { by, target })` | Mise à l'échelle selon `"bound"` (par défaut) ou `"rms"` |
| `bound(signal)` | Plafond garanti de la valeur absolue |
| `rms(signal)` | Valeur efficace |
| `assertFinite(signal)`, `assertMetadata(value)` | Lèvent une erreur si le signal ou les métadonnées sont invalides |

## Formats

| Fonction | Effet |
|---|---|
| `serialize(signal, { bits })` | Precision, métadonnées comprises. 64 bits : exact. 32 bits : arrondi |
| `encodeCompact(signal, { tolerance, duration, mode })` | Compact, sans les métadonnées. Rend `{ bytes, mode, maxError }` |
| `deserialize(bytes)` | Lit les deux formats |

`encodeCompact` rend le signal sous forme canonique : la courbe est conservée, pas l'ordre des ondes. En mode libre, l'erreur n'est garantie que pour |t| ≤ `duration`.

## Code d'origine

| Fonction | Effet |
|---|---|
| `fromRadianSeries([f, a, p, …])` | Série de `noyau.js` |
| `decodeLegacyWaves(bytes)` | Ondes de 3 octets de `onde.js` |
| `encodeLegacyWaves(signal)` | L'inverse, expérimental. Rend `{ bytes, maxError }`. Refuse les fréquences non entières en radians et les amplitudes au-delà de 1,6 |

Ces fonctions ne lisent pas un fichier `.sin` entier. Shape lit et écrit ses groupes de tracés, mais pas encore les couleurs, dégradés, découpes et traits de plume.

## Erreurs

Arguments invalides et données abîmées lèvent une `RangeError`. Par souci de vitesse, `wave`, `sample`, `sampleRange`, `compose` et `transform` ne vérifient pas que les paramètres des ondes sont finis.

# API de `@sinus/shape`

```ts
import { decodeShape, encodeShape, polygon, shapeToSvg } from "@sinus/shape";

const bytes = encodeShape([polygon([[0, 0], [100, 0], [50, 80]])]);
shapeToSvg(decodeShape(bytes), { tolerance: 0.1 });
```

| Fonction | Effet |
|---|---|
| `encodeShape(path, { tolerance })`, `decodeShape(bytes)` | Contours exacts vers octets, octets vers ondes |
| `shapeFromPath(path, options)` | Les deux à la suite |
| `encodeOutline(path, { unit, tolerance, legacy })`, `decodeOutline(bytes, unit)` | Sans en-tête, pour les inclure dans un autre format |
| `flatten(shape, { tolerance })` | Lignes brisées à dessiner |
| `pointAt(contour, t)` | Un point, t de 0 à 1 |
| `transformShape(shape, matrix)` | Transformation affine, sans perte |
| `limitHarmonics(shape, count)` | Simplifie en gardant les extrémités |
| `composeShapes`, `fitShape`, `shapeBounds` | Assembler, cadrer, mesurer |
| `ellipse`, `arc`, `polygon`, `polyline`, `quadratic` | Construire |
| `exactShape(path)` | Contours exacts vers ondes, sans perte ni octets. `shapeFromPath` passe par le format réduit |
| `deformShape(shape, { x, y }, { tolerance })` | Lignes brisées déformées. Chaque axe est une liste d'ondes `{ frequency: [fx, fy], amplitude, phase }` |
| `strain(deformation)`, `deformPoint(point, deformation)` | Étirement maximal ; un seul point |
| `layerLines(layer, { tolerance })`, `layersToSvg(layers, options)` | Calques : `{ shape, deformation, transform, fill, stroke, opacity }`. La déformation agit avant la transformation |
| `multiply(outer, inner)`, `applyMatrix(m, point)` | Transformations affines |
| `shapeToSvg(shape, { tolerance, fill })` | Document SVG |

`tolerance` vaut pour chaque axe. L'erreur totale peut donc la dépasser légèrement (jusqu'à √2 fois, plus l'arrondi des coordonnées).

# API de `@sinus/motion`

```ts
import { animateLayer } from "@sinus/motion";

const swing = { rotation: { waves: [{ frequency: 0.5, amplitude: 0.2, phase: 0 }] }, pivot: [50, 0] } as const;
animateLayer(layer, [swing], 1.25); // le calque à l'instant 1,25
```

| Élément | Effet |
|---|---|
| `Motion` | `x`, `y`, `rotation` (radians), `scaleX`, `scaleY`, `pivot`, `deformation`, `clock`. Chaque valeur est un nombre ou une piste |
| `Track` | Un signal, plus `slope` par unité de temps |
| `poseAt(motion, t)` | `{ transform, deformation }` à l'instant t |
| `combinedPose(motions, t)` | Plusieurs mouvements ; le premier est le plus proche de la forme |
| `animateLayer(layer, motions, t)` | Le calque à l'instant t |
| `transition(from, to, duration)` | Piste douce de `from` à `to`, à jouer avec une horloge `once` |
| `Clock` | `start`, `speed`, `duration`, `mode` : `once`, `loop` ou `alternate` |

Une onde de déformation avance de `rate` cycles par unité de temps.

# API de `@sinus/typography`

```ts
import { CanvasTextRenderer, GlyphOutlines, layoutText, SinusFont, STYLES } from "@sinus/typography";

const font = new SinusFont(bytes); // un fichier de fonts/
const style = STYLES.reading;
const layout = layoutText(font, "Où ça ?", { size: 20, width: 320, style });
new CanvasTextRenderer(new GlyphOutlines(font, style)).draw(context, layout);
```

| Élément | Effet |
|---|---|
| `encodeFont(source, tolerance)` | Crée un fichier de police |
| `font.find(code)`, `glyph(id)`, `advance(id)`, `kerning(a, b)` | Numéro, tracé, chasse, crénage |
| `font.ligature(glyphs, at)` | La plus longue ligature à cette place, ou `null` |
| `font.missing(text)` | Caractères que la police ne sait pas dessiner |
| `layoutText(font, text, { size, width, style, align, ligatures })` | Lignes et positions. `start` et `end` renvoient au texte d'origine. Ligatures : par défaut, seulement si `letterSpacing` vaut 0 |
| `STYLES` | `reading`, `natural`, `geometric`, `calligraphic`, `simplified` |
| `outlines.withPhase(phase)` | Même texte, ondes décalées. Les contours de départ sont partagés, jamais refaits |
| `new AnimatedText(outlines, layout, tolerance)` | Texte qui ondule, préparé une fois. La méthode rapide pour animer |
| `animated.pathData(phase)`, `points(phase)` | Une image : tracé en texte, ou coordonnées dans un tableau réutilisé |
| `renderer.draw(context, layout, x, y, [début, fin])` | Dessine, au besoin seulement certaines lignes |
| `layoutToSvg(layout, outlines, fill)` | Document SVG, avec le texte d'origine en titre |
