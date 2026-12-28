# Mesures

## Core

Produites par `npm run bench`, sur un serveur. **Aucune mesure n'a encore été faite sur un téléphone.**

Node v22.24.0, linux x64

| Opération | Durée médiane (ms) | Millions d'ondes/s |
| --- | ---: | ---: |
| sample, 4096 instants × 32 ondes | 2.644 | 50 |
| sampleRange, même travail | 0.400 | 328 |
| analyze, 256 échantillons, 128 harmoniques | 0.164 |  |
| serialize, 32 ondes | 0.0097 |  |
| deserialize Precision | 0.0050 |  |
| encodeCompact harmonique | 0.099 |  |
| encodeCompact libre | 6.777 |  |
| deserialize Compact | 0.0289 |  |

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

## Format de 3 octets et stabilité

Produites par `npm run bench:formats`, avec des signaux aléatoires reproductibles.

Fréquences entières, 200 signaux par ligne. Erreurs en part de la somme des amplitudes ; tailles moyennes, en-tête compris.

| Ondes | Erreur observée, médiane (3 octets) | Erreur observée, pire (3 octets) | Octets (3 octets) | Octets (Compact, même garantie) | Octets (Precision 64) |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 4 | 0.91 % | 1.80 % | 15 | 43 | 111 |
| 16 | 0.57 % | 0.90 % | 43 | 71 | 399 |
| 64 | 0.28 % | 0.44 % | 100 | 129 | 1551 |

Fréquences réelles, 16 ondes : fréquence arrondie à l'entier, comme l'exige le format de 3 octets, face à Compact avec une tolérance de 1 %.

| Durée (unités de t) | Erreur médiane (arrondi) | Erreur médiane (Compact) | Octets (Compact) |
| ---: | ---: | ---: | ---: |
| 0.1 | 0.51 % | 0.18 % | 81 |
| 1 | 7.49 % | 0.32 % | 88 |
| 10 | 75.79 % | 0.41 % | 95 |

Stabilité : pire erreur de `sample` face à un calcul de phase exact, 500 signaux d'une onde, fréquences jusqu'à 40.

| Durée jusqu'à | Erreur / amplitude |
| ---: | ---: |
| 1 | 2.1e-14 |
| 1 000 | 1.3e-11 |
| 1 000 000 | 2.3e-8 |
| 1 000 000 000 | 1.8e-5 |

Ce qu'il faut en retenir :

- Avec des fréquences entières, 3 octets par onde suffisent pour une erreur observée de moins de 2 %.
- À garantie égale, Compact n'écrit pas plus d'octets par onde. Sa différence de taille, 28 à 29 octets, est son en-tête : version, échelle et décalage.
- Avec des fréquences réelles, l'arrondi rend le signal faux en quelques unités de t. `encodeLegacyWaves` les refuse donc.
- L'erreur de calcul est d'environ 2π·|f·t|·10⁻¹⁶ fois l'amplitude. Elle est inaudible et invisible aux durées d'un son, d'une animation ou d'une page.

## Glyphes et polices

Produites par `npm run bench:fonts`, avec une tolérance de 0,1 % du corps, sur tous les glyphes dont le tracé est visible.

| Police | Encodeur | Octets des tracés | Erreur médiane (% du corps) | Pire erreur (% du corps) |
|---|---|---:|---:|---:|
| Literata | d'origine | 42130 | 0.109 | 0.446 |
| Literata | vérifié | 44100 | 0.107 | 0.141 |
| Inter | d'origine | 50366 | 0.091 | 0.237 |
| Inter | vérifié | 52761 | 0.087 | 0.139 |

| Fichier | Octets | Compressé (gzip) | WOFF d'origine |
|---|---:|---:|---:|
| `literata.snf` | 47921 | 25400 | 25100 |
| `inter.snf` | 32968 | 17323 | 30696 |

L'encodeur vérifié coûte environ 5 % d'octets de plus et supprime les plus gros écarts.

Lors de l'audit, sur 63 lettres et chiffres de DejaVu Sans, l'encodeur d'origine donnait 5 796 octets, contre 4 753 en TrueType sans hinting.

## Rendu dans Chromium

Mesures ponctuelles, non automatisées, sur un serveur sans carte graphique et un écran de téléphone simulé (densité 3). **Elles ne prédisent pas la vitesse d'un vrai téléphone** ; la page de test donne la mesure sur l'appareil.

| Opération sur 2 000 caractères | Durée |
|---|---:|
| Ouvrir la police et préparer les lettres | 5 ms |
| Mettre en page | 1 ms |
| Dessiner | 21 à 26 ms |
| Une image animée | 28 à 33 ms |

Largeur des lignes par rapport au texte natif du navigateur : écart de 0,001 % avec Literata et de 0,15 % avec Inter.

## Formes déformées et mouvement

Produites par `npm run bench:motion`. Calcul des contours seulement, sans le dessin, sur un serveur : aucune mesure sur téléphone.

Node v22.24.0, tolérance de 0,2 unité.

| Calcul | Durée | Points |
|---|---:|---:|
| Pose complète, une onde de déformation | 0.5 µs |  |
| Carré de 400 unités, deux ondes | 15.9 µs | 269 |
| 200 ellipses, deux ondes | 1.68 ms | 8800 |
| Scène de démonstration (800 × 450, 10 calques) | 66.0 µs | 722 |
