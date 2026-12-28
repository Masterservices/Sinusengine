# Mesures

## Core

Produites par `npm run bench`, sur un serveur. **Aucune mesure n'a encore été faite sur un téléphone.**

Node v22.24.0, linux x64

| Opération | Durée médiane (ms) | Millions d'ondes/s |
| --- | ---: | ---: |
| sample, 4096 instants × 32 ondes | 2.679 | 49 |
| sampleRange, même travail | 0.427 | 307 |
| analyze, 256 échantillons, 128 harmoniques | 0.160 |  |
| serialize, 32 ondes | 0.0143 |  |
| deserialize Precision | 0.0174 |  |
| encodeCompact harmonique | 0.095 |  |
| encodeCompact libre | 4.008 |  |
| deserialize Compact | 0.0290 |  |

Taille pour 32 ondes, en-tête compris

| Format | Erreur garantie / bound | Octets | Octets/onde |
| --- | ---: | ---: | ---: |
| Precision 64 | 0 | 783 | 24.5 |
| Precision 32 | arrondi float32 | 395 | 12.3 |
| Compact harmonique, tolérance 0.01 | 5.5e-3 | 95 | 3.0 |
| Compact libre sur ±1, tolérance 0.01 | 9.2e-3 | 157 | 4.9 |
| Compact libre sur ±10, tolérance 0.01 | 9.7e-3 | 169 | 5.3 |
| Compact harmonique, tolérance 0.001 | 4.7e-4 | 111 | 3.5 |
| Compact libre sur ±1, tolérance 0.001 | 8.7e-4 | 197 | 6.2 |
| Compact libre sur ±10, tolérance 0.001 | 9.0e-4 | 209 | 6.5 |
| Compact harmonique, tolérance 0.0001 | 7.3e-5 | 127 | 4.0 |
| Compact libre sur ±1, tolérance 0.0001 | 7.7e-5 | 237 | 7.4 |
| Compact libre sur ±10, tolérance 0.0001 | 9.5e-5 | 249 | 7.8 |

Les tailles concernent 32 ondes aléatoires. Les 29 à 31 octets d'en-tête pèsent lourd sur les petits signaux.

## Glyphes, avec le code d'origine

Mesure ponctuelle de `trait.js` et `onde.js`, faite pendant l'audit ; elle n'est pas encore automatisée dans ce dépôt. 63 lettres et chiffres de DejaVu Sans, comparés aux contours de la police. Taille TrueType sans hinting : 4 753 octets.

| Réglage `eps` | Erreur maximale médiane (% du corps) | Octets |
|---:|---:|---:|
| 0,002 | 0,18 | 4 880 |
| 0,001 | 0,10 | 5 796 |
| 0,0005 | 0,05 | 6 959 |

La police contient, dans le « u », un contour réduit à un point invisible. L'encodeur le supprime, ce qui fausse la mesure de ce seul glyphe.
