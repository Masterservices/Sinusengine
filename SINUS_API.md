# API de `@sinus/core`

```ts
import { analyze, encodeCompact, deserialize, sample } from "@sinus/core";

const signal = { waves: [{ frequency: 2, amplitude: 1, phase: 0 }], offset: 0.5 };
sample(signal, 0.125); // 1.5

const { bytes, maxError } = encodeCompact(signal, { tolerance: 0.001 });
deserialize(bytes); // le même signal, à maxError près
```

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
| `compose(signals)` | Somme |
| `transform(signal, { gain, timeScale, timeShift, phaseShift, offset })` | `gain · s(timeScale · t + timeShift) + offset` |
| `canonicalize(signal)` | Même courbe, écriture unique et triée |
| `normalize(signal, { by, target })` | Mise à l'échelle selon `"bound"` (par défaut) ou `"rms"` |
| `bound(signal)` | Plafond garanti de la valeur absolue |
| `rms(signal)` | Valeur efficace |

## Formats

| Fonction | Effet |
|---|---|
| `serialize(signal, { bits })` | Precision. 64 bits : exact. 32 bits : arrondi |
| `encodeCompact(signal, { tolerance, duration, mode })` | Compact. Rend `{ bytes, mode, maxError }` |
| `deserialize(bytes)` | Lit les deux formats |

`encodeCompact` rend le signal sous forme canonique : la courbe est conservée, pas l'ordre des ondes. En mode libre, l'erreur n'est garantie que pour |t| ≤ `duration`.

## Code d'origine

| Fonction | Effet |
|---|---|
| `fromRadianSeries([f, a, p, …])` | Série de `noyau.js` |
| `decodeLegacyWaves(bytes)` | Ondes de 3 octets de `onde.js` |

Ces fonctions ne lisent pas un fichier `.sin` entier : ce sera le rôle de Shape.

## Erreurs

Arguments invalides et données abîmées lèvent une `RangeError`. Par souci de vitesse, `wave`, `sample`, `sampleRange`, `compose` et `transform` ne vérifient pas que les paramètres des ondes sont finis.
