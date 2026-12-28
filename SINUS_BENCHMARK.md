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
| `literata.snf` | 43315 | 23217 | 25100 |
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
