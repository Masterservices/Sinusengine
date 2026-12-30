# Banc isolé des optimisations

Expérimental. Rien ici n'est dans le paquet Sinusengine, ni dans le composant de référence (`modules/sinus-drawing`).

## Lancer

Il faut Node 22, Java 21 et Gradle, sans SDK Android. Depuis la racine : `npm ci`, puis `npm run demo:install`.

| But | Commande, depuis ce dossier |
|---|---|
| Tous les essais | `./run.sh` |
| Cycle de vie et concurrence | `./run.sh --tests LifecycleTest` |
| Parallélisme, en gardant chaque durée | `./run.sh --tests ParallelTest -Praw=$PWD/brut.csv` |
| Journal et sauvegardes | `./run.sh --tests JournalTest` |
| Arrêt des mesures | `./run.sh --tests WorkTest` |
| Reproduire les défauts de `52321a2` | `./reproduce.sh build/scenes` : cette commande doit échouer |

Le vrai `LabView.kt` est essayé, avec le vrai moteur de dessin d'Android 15 (Robolectric). Seules les classes d'Expo sont remplacées, dans `src/stubs`.

Corrections du journal et de l'arrêt des mesures : [CORRECTIONS-2026-12-30.md](CORRECTIONS-2026-12-30.md).

## A. Cycle de vie

**Deux défauts de `52321a2`, reproduits sur ordinateur :**

- **Retrait puis remise immédiats :** l'ancien et le nouveau fil utilisaient le même dessin. Constaté à 30 tours sur 30. Le processus s'est arrêté sur une corruption de mémoire native dans 3 lancements sur 5.
- **Même texte dans deux composants :** les lettres déformées étaient rangées dans la scène, commune aux deux. 13 images fausses sur 20.

**Correction :**

- `Generation.kt` : chaque pose du composant crée son fil, son dessin et ses images. Un ancien fil n'a aucune référence vers ceux de la suivante.
- Les lettres déformées appartiennent au dessin, et la scène ne change plus.
- `LabPainter` refuse un second fil dans le même dessin, et le compte.
- Un retrait annule la demande en attente. L'image en cours s'arrête au morceau suivant et n'est jamais montrée. Le dessin lui-même (`drawPath`) ne peut pas être coupé : le fil finit au plus tard après lui.

**À savoir :** après des retraits très rapides, jusqu'à 4 anciens fils peuvent finir en même temps, chacun avec ses 4 images en mémoire.

## B. Cadence présentée

`Presented.kt` suit chaque image jusqu'à l'écran, de la même façon pour toutes les versions.

| Android | Instant relevé |
|---|---|
| 10 à 12 | Image envoyée au système d'affichage |
| 13 et plus | Image prise par le système d'affichage |

Sur simulateur, ce relevé est comparé à celui du système (`dumpsys SurfaceFlinger`), dans les fichiers `*-ecran.txt`.

Les versions « bis » font le même travail que 1 et 2, mais peignent au moment du dessin de la fenêtre, comme la référence. Elles servent à comprendre la cadence.

## C. Parallélisme

| Machine | 1 fil | 4 fils, objets voisins | 4 fils, objets écartés |
|---|---|---|---|
| Ordinateur 1 | 15,4 ms | 13,4 ms | 6,9 ms |
| Ordinateur 2 (GitHub) | 10,0 ms | 4,2 ms | 3,9 ms |
| Android 10 simulé | 25,3 ms | 14,7 ms | 12,8 ms |
| Android 15 simulé | 18,7 ms | 7,0 ms | 7,1 ms |

- **Mesuré :** plusieurs fils accélèrent le tracé partout. L'effet de l'écart dépend de la machine : fort sur l'ordinateur 1, faible ou nul ailleurs.
- **Non démontré :** le « false sharing ». C'est une explication possible pour l'ordinateur 1. Aucun compteur du processeur ne l'a confirmée.

**Objets natifs `Path` :**

| Où | Taille du bloc | Place |
|---|---|---|
| Ordinateur (glibc) | 32 octets, dont 8 d'en-tête | Alignés sur 16 octets ; 32 octets entre voisins |
| Android 15 simulé | Non lisible | Places 16 ou 48 dans une tranche de 64 octets ; en général, plusieurs centaines d'octets entre deux objets créés à la suite |
| Android 10 simulé | Non lisible | Adresses cachées par Android |

Sur le Huawei, les adresses seront sans doute cachées aussi. Les durées, elles, seront mesurées.

## Résultats gardés

`results/2026-12-29/` :

- `parallelisme-ordinateur.csv` : chaque durée, ordinateur 1.
- `mesures-du-message-precedent.txt` : médianes des 8 séries d'une mesure antérieure. Ses durées une par une n'avaient pas été gardées.
- `simulateurs/` : relevés complets, un fichier par version, par Android et par essai, y compris les essais échoués.
