# Rapport — M7, fluidité des lettres animées

## 1. État

Niveaux 0 (mesures détaillées) et 1 (calcul, sans perte de précision) terminés. **Sur le HUAWEI MAO-LX9N, le mot progresse, mais la phrase reste saccadée : 14 images par seconde.** Le frein principal est maintenant l'affichage.

Aucune version publiée. Pas de React Native Skia, pas de réduction de qualité, Lectio non touché.

## 2. Travail réalisé

Point de départ, mesuré par l'utilisateur sur HUAWEI MAO-LX9N, Android 12, au commit `82bd262` :

| | Images par seconde | Calcul par image |
|---|---|---|
| Bateau | 60 | 3,1 ms |
| Mot | 21 | 23 ms |
| Phrase | 7 | 75 ms |

Trois optimisations, chacune dans son commit :

- **1a, contours gardés.** `withPhase()` recopiait un cache souvent vide : les contours étaient refaits à chaque image. Le cache est maintenant partagé.
- **1b, sans sinus répétés.** `AnimatedText` utilise `sin(θ + φ) = sin θ · cos φ + cos θ · sin φ`. C'est la même onde, avec deux fonctions trigonométriques par image au lieu de deux par point.
- **1c, texte direct.** Le tracé s'écrit sans tableaux intermédiaires. Près d'une égalité d'arrondi, `toFixed` décide encore, comme avant.

La page **Vitesse** compare l'ancienne méthode et les nouvelles sur le même téléphone, avec les mêmes scènes, tailles et tolérances. Elle sépare :

| Mesure | Comment |
|---|---|
| Points, tracés | 40 images aux mêmes instants, sans affichage |
| Mémoire et nettoyages | Compteurs de Hermes, pendant ce calcul seul |
| React | De l'envoi d'une image à sa prise en compte |
| Affichage seul | Images déjà calculées, redonnées en boucle : la limite de l'écran |
| Dessin | Durées fournies par Android (`FrameMetrics`) : préparation, qui comprend la lecture du tracé ; dessin ; envoi à l'écran |

Une mesure sur deux part de la fin, pour que la chauffe ne pénalise pas toujours la même méthode.

## 3. Fichiers

- **Créés :** `packages/typography/src/animate.ts`, `packages/typography/test/animate.test.ts`, `packages/shape/test/path.test.ts`, `apps/mobile/src/methods.ts`, `apps/mobile/src/frameTimes.ts`, `apps/mobile/modules/frame-times/` (lecture des durées d'Android, démonstration seulement), ce rapport.
- **Modifiés, moteur :** `packages/typography/src/render.ts` et `index.ts`, `packages/shape/src/svg.ts` et `index.ts`.
- **Modifiés, démonstration et essais :** `apps/mobile/src/Speed.tsx`, `screens.tsx` (le contour rouge immobile n'est plus réécrit à chaque image), `tools/check-apk.ts`, `tools/mobile.test.ts`, `.github/workflows/iphone.yml`.
- **Modifiés, documentation :** API, décisions, questions, essais mobiles, état des jalons, feuille de route, guide de la démonstration.
- **Supprimés :** aucun. Aucune fonction retirée ; `AnimatedText`, `GlyphOutlines.still` et `pointsToPathData` s'ajoutent.

Polices, styles, formes, proportions et formules d'animation : inchangés.

## 4. Décisions

D35 à D37 dans [DECISIONS.md](../DECISIONS.md).

## 5. Tests réellement exécutés

### Exactitude

| Contrôle | Résultat |
|---|---|
| Moteur, après chaque optimisation | 110, 111, puis 113 sur 113 |
| 1a contre un calcul neuf | Points strictement égaux |
| 1b et 1c contre l'ancienne méthode : 2 polices, 6 styles, 200 instants, soit 2 400 images | Tracés identiques au caractère près |
| Coordonnées avant arrondi, mêmes images, lettres de 60 pixels | Écart sous 0,000 000 000 001 pixel |
| 1c sur des nombres choisis près des égalités d'arrondi, de 0 à 6 décimales | Texte identique |
| Chaque méthode, dans Node et Hermes, Expo 54 et 58 | 7 essais sur 7 pour chaque version |
| Paquet | 6 sur 6 |
| APK sur Android 10 et 15 simulés | 20 contrôles sur 20, tracés identiques, captures regardées |

L'écart infime de 1b vient de l'arrondi des nombres de l'ordinateur, pas d'une approximation. En théorie, il pourrait faire basculer la deuxième décimale d'un nombre situé exactement entre deux valeurs, soit 0,01 unité ; aucune des 2 400 images ne le montre.

### Vitesse sur ordinateur, dans Hermes

Calcul seul, par image. **Ces durées ne sont pas celles d'un téléphone.**

| | Mot | Phrase | Mémoire, phrase |
|---|---|---|---|
| Avant | 1,67 ms | 13,76 ms | 5 053 Ko |
| 1a | 0,96 ms | 9,48 ms | 2 996 Ko |
| 1a + 1b | 0,73 ms | 7,36 ms | 2 439 Ko |
| 1c seule | 1,33 ms | 10,24 ms | 4 677 Ko |
| **Après (1a + 1b + 1c)** | **0,29 ms** | **2,80 ms** | **1 085 Ko** |

1b s'appuie sur les contours gardés : elle ne peut pas être mesurée sans 1a. Pour le bateau, seule 1c compte : 0,80 à 0,59 ms.

Le prototype du diagnostic annonçait 1,9 ms pour la phrase. La version finale prend 2,8 ms, car elle respecte exactement l'ancien arrondi dans tous les cas.

### Vitesse sur Android simulé

Un essai par appareil, au commit `763c6da`. **Un simulateur n'est pas un téléphone :** il dessine sans carte graphique, et ses mesures varient beaucoup.

| Images par seconde | Android 10 simulé | Android 15 simulé |
|---|---|---|
| Bateau, avant → après | 36 → 35 | 25 → 29 |
| Mot, avant → après | 36 → 36 | 21 → 28 |
| Phrase, avant → après | 24 → 30 | 13 → 26 |
| Phrase, affichage seul | 33 | 29 |

| Phrase, calcul seul | Android 10 simulé | Android 15 simulé |
|---|---|---|
| Points, avant → après | 4,9 → 0,6 ms | 30,3 → 0,8 ms |
| Tracés, avant → après | 5,8 → 1,9 ms | 20,5 → 2,6 ms |
| Mémoire par image, avant → après | 3 735 → 1 069 Ko | 3 735 → 1 070 Ko |

**Enseignement :** après optimisation, la phrase s'approche de la limite de l'affichage seul. Sur ces simulateurs, le calcul n'est plus le frein principal ; l'affichage l'est. Le téléphone dira s'il en va de même.

Prises séparément, 1a et 1c n'accélèrent pas toujours l'animation sur simulateur : 13 → 12 images par seconde pour 1a sur Android 15, 24 → 23 pour 1c sur Android 10. Ces écarts sont dans la variation habituelle.

### Vitesse sur un vrai téléphone

HUAWEI MAO-LX9N, Android 12, commit `763c6da`, **une seule mesure complète**, en ordre inversé (« après » mesuré avant « avant »). 20 contrôles sur 20, tracés identiques.

| Images par seconde | Avant | 1a | 1a + 1b | 1c | Après | Affichage seul |
|---|---|---|---|---|---|---|
| Bateau | 60 | — | — | — | 57 | 60 |
| Mot | 32 | 38 | 38 | 33 | **49** | 60 |
| Phrase | 11 | 13 | 12 | 7 | **14** | **34** |

Durées médianes d'une image de la phrase :

| | Avant | Après | Affichage seul |
|---|---|---|---|
| Calcul, pendant l'animation | 46,0 ms | 22,2 ms | — |
| Préparation, qui comprend la lecture du tracé | 33,6 ms | 31,5 ms | 14,7 ms |
| Dessin | 3,9 ms | 5,4 ms | 3,2 ms |
| Envoi à l'écran | 5,7 ms | 19,5 ms | 4,5 ms |

- **La phrase plafonne à 34 images par seconde sans aucun calcul.** Optimiser encore le calcul ne peut pas suffire.
- **Hypothèse H1 du diagnostic écartée :** le dessin par le processeur ne prend que 3 à 5 ms. Le poste le plus lourd est la préparation, où React Native transmet le tracé et où react-native-svg relit ses 95 551 caractères.
- **La vitesse du processeur varie beaucoup.** Le calcul du bateau prend 3 ms pendant l'animation, mais 10 à 11 ms seul. Avec le même code d'origine, la phrase est passée de 75 à 46 ms entre deux mesures. Un écart de quelques images par seconde, comme 60 à 57 pour le bateau ou 7 pour 1c seule, ne prouve donc rien sur une seule mesure.
- **L'estimation du diagnostic était trop optimiste :** environ 10 ms annoncées pour le calcul de la phrase, 22 mesurées.
- **Non expliqué :** la préparation double quand le calcul tourne en même temps, et varie de 0,2 à 8,1 ms pour le mot.

### Non exécuté

- Une deuxième mesure sur le téléphone, en ordre normal.
- Un vrai iPhone. L'iPhone simulé a réussi son essai au commit `763c6da`.

## 6. Problèmes et limites

- **La phrase n'atteint 60 images par seconde sur aucun Android simulé.** Le niveau 1 réduit le calcul, pas l'affichage.
- Le mot animé coûtait 7 fois le bateau sur le téléphone lors de la première mesure, 4 fois à la seconde, 2 fois sur ordinateur. La vitesse variable du processeur est une explication probable, non prouvée.
- Mesurer coûte aussi un peu de temps : les compteurs d'Android ajoutent un léger travail, identique pour toutes les méthodes.
- `Partager les résultats` donne toutes les lignes ; l'écran en affiche beaucoup.

## 7. Questions

Q8 (résultats sur téléphone) dans [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).

## 8. Prochain travail recommandé

Suite donnée dans [le rapport sur l'affichage](M7_RENDERING_PHASES_REPORT.md).

1. Refaire une mesure complète, en ordre normal, pour vérifier le bateau et la variation.
2. Après accord, essayer dans la démonstration un affichage qui ne passe plus par du texte : petit composant Android propre au projet, ou React Native Skia.

## 9. GitHub

| Commit | Contenu |
|---|---|
| `cc8358f` | 1a |
| `0681439` | 1c |
| `85791e4` | 1b |
| `763c6da` | Mesures détaillées ; commit de l'APK |

- **APK :** [sinus-demo-763c6da.apk](https://github.com/Masterservices/Sinusengine/actions/runs/52328029705/artifacts/18064119019), 54 253 003 octets, disponible jusqu'au 28 mars 2027.
- **SHA-256 :** `ed09aa3bdfb796c19a9b5871f258a66f9b81e29e95eb58a8d9f2bb9908924d27`
- **Signature :** clé d'essai publique d'Expo, la même que l'APK précédent.

Branche `claude/sinus-generative-engine-fasfkd`. Aucun tag, aucune version, aucune pull request.
