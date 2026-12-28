# Audit M0

Réalisé le 28 décembre 2026 sur le commit `91f9ff3`, et laissé tel quel depuis. Les passages sur le lecteur PDF précèdent sa séparation dans Lectio (décision D14). Chaque constat est marqué **Vérifié** (code lu ou exécuté) ou **Hypothèse**.

## Périmètre

| Source | Contenu | Examen |
|---|---|---|
| Dépôt `Masterservices/Sinusengine` | Moteur TypeScript, six modules d'origine, page de test | Complet : code, types, compilation, tests |
| Artefact Modulo | Bibliothèque d'origine de 17 modules | Noyau, courbes et grille de lettres lus ; le reste parcouru par recherche |
| Artefacts Sinuo, Ondulo, Houle, Accent juste, Bavardo | Démonstrations | Lecture partielle et recherche |
| Dépôt `Masterservices/Lectio` | Aucun commit | Vide |

Aucun dépôt `sinengine` n'existe sur le compte (**Vérifié**). `Sinusengine` est considéré comme le dépôt visé par la spécification.
Les autres dépôts du compte n'ont pas été ouverts : une recherche de code « sinus » n'y a rien donné, ce qui n'est pas une preuve d'absence.

## Architecture trouvée

TypeScript, Node 22.18 ou plus, npm workspaces. Le moteur n'a aucune dépendance externe à l'exécution. Outils de développement : TypeScript, esbuild, opentype.js, deux polices libres.

| Paquet | Dépend de | État |
|---|---|---|
| `packages/core` | rien | Écrit et testé |
| `packages/shape` | core | Écrit et testé |
| `packages/typography` | core, shape | Écrit et testé |
| `apps/specimen` | typography | Page de test, pas un produit |
| Audio, Motion, Composition, lecteur PDF | | N'existent pas dans le dépôt |

Ce code a été écrit avant la spécification par jalons. Il couvre une partie de M1, M2 et M3, comparée plus bas à leurs critères.

## Fonctions mathématiques

- **Vérifié.** Le Core calcule `a·sin(2πft + p)` en flottants 64 bits, retire les tours entiers avant la multiplication par 2π. *Corrigé en M2 : l'erreur grandit avec f·t. À t = 10⁹, elle reste nulle ou presque si f·t est exact, mais atteint 2·10⁻⁵ de l'amplitude pour des fréquences quelconques jusqu'à 40.*
- **Vérifié.** Le code d'origine calcule `a·sin(f·t + p)`, avec f en radians. La conversion est explicite et testée contre l'original.
- **Vérifié.** `encodeShape` en mode `legacy` rend les mêmes octets que l'original sur 460 glyphes et 300 tracés au hasard.

## Représentation et compression

- **Vérifié.** Deux formats versionnés. Precision 64 bits est exact ; Compact annonce une erreur maximale, et les tests vérifient qu'elle est respectée.
- **Vérifié.** Onde de 3 octets, avec fréquences entières, amplitude en racine carrée et phase sur 8 bits : pire erreur observée de 0,64 % de la somme des amplitudes (200 signaux de 16 ondes). C'est un essai ponctuel.
- **Vérifié.** Avec des fréquences réelles sur 8 bits, l'erreur médiane atteignait 19,6 % pour t ≤ 1 et 98 % pour t ≤ 10, lors de l'essai précédant le Core. Ce format convient donc aux fréquences entières, pas aux fréquences quelconques.
- **Vérifié. Écart avec la spécification.** Le format Precision ne conserve aucune métadonnée : un champ ajouté à un signal disparaît à l'enregistrement.
- **Vérifié. Écart.** Les ondes de 3 octets peuvent être lues (`decodeLegacyWaves`), pas écrites.

## `ecris()` et la grille 4×6

- **Vérifié.** Aucune fonction `ecris()` dans les fichiers accessibles. Le mot n'apparaît que dans une réplique de jeu. Son défaut supposé ne peut donc pas être confirmé.
- **Vérifié.** La grille 4×6 existe : table `GLY` de `modules/perseo.js` dans Modulo, dessinée par `lettre()`. Points de 0 à 4 en x et de 0 à 6 en y, traits droits ou lissés.
- **Vérifié.** Elle contient 38 signes : A à Z, 0 à 9, « - » et « ! ». Ni minuscules, ni accents. Les noms sont mis en capitales et **perdent leurs accents** avant d'être dessinés.
- **Vérifié.** `lettre()` n'applique aucune onde. L'affiche décale une lettre sur deux d'un bloc, vers le haut ou le bas. C'est un déplacement de la lettre entière, proche du défaut décrit, mais volontaire et sans onde.
- **Vérifié.** Dans le moteur actuel, la déformation est **locale**. Sur un « g » en style naturel, les points d'une même lettre se déplacent de −0,008 à +0,008 corps, dans les deux sens.
- **Complété le même jour.** Le titre de Modulo applique bien la même valeur d'onde à toute une lettre. Voir [la recherche d'`ecris()`](ECRIS_SEARCH.md).
- **Conclusion.** La grille reste utile comme style « trait » en capitales. Elle ne peut pas servir à lire un document.

## Applications et sources réutilisables, hors dépôt

| Source | Contenu | Jalon concerné |
|---|---|---|
| `papier.js` (dans `legacy/`) | Lecture des courbes d'un PDF, sans restituer le texte | M5, affichage fidèle |
| `film.js`, animations de `perseo.js` | Vidéo ; articulations animées par sommes de sinus | M4 |
| `son.js` (dans `legacy/`) | Sons courts par oscillateurs du navigateur | Audio |
| Accent juste | Enregistrement au micro et comparaison de prononciation | Audio, à auditer |
| Ondulo | Lettres en 3D définies par des ondes | Typography, à évaluer |

Rien dans ces sources n'a été validé comme synthèse vocale intelligible.

## Écarts avec les critères des jalons

| Jalon | Satisfait | Manque |
|---|---|---|
| M1 | Core indépendant, types, validation, documentation, tests | Place des extensions futures et des métadonnées |
| M2 | Ondes, composition, deux formats, pertes mesurées | Métadonnées ; format de 3 octets en écriture, avec mesures automatisées |
| M3 | Texte intact, accents composés, crénage, déformation locale, cinq styles | Ligatures, tests d'images automatiques, mesures sur téléphone |
| M4 | Primitives, transformations, formes composées | Déformation par ondes dans Shape (elle est dans Typography), module Motion |
| M5 à M8 | | Tout |

## Points forts vérifiés

1. Core sans dépendance, séparation des modules respectée.
2. Fidélité au code d'origine prouvée à l'octet près.
3. Le texte source n'est jamais modifié ; chaque glyphe renvoie à sa place d'origine.
4. Les données abîmées provoquent une erreur claire dans les trois formats.

## Faiblesses vérifiées

1. Aucun contrôle automatique à chaque envoi : les tests ne tournent qu'à la main.
2. Aucun test d'images. La comparaison avec le navigateur était ponctuelle.
3. Pas de ligatures ni d'emojis composés ; seul le latin de base est couvert.
4. Dessiner 2 000 caractères prend 21 à 26 ms sur un serveur sans carte graphique. Aucune mesure sur téléphone.
5. Pas de branche `main` : la branche de travail est la branche par défaut.
6. Dépôt public sans licence pour le code. Seules les polices ont la leur.

## Risques techniques

| Risque | Gravité | Réponse proposée |
|---|---|---|
| Rendu trop lent sur téléphone | Élevée | Mesurer tôt ; si besoin, garder l'image des mots déjà dessinés |
| Structure des PDF mal reconstruite (colonnes, tableaux) | Élevée | Collection de PDF de test dès le début de M5 ; toujours pouvoir revoir la page d'origine |
| Ondulation nuisible à la lecture | Moyenne | Lettres stables par défaut ; évaluer avec des lecteurs |
| Caractères absents des polices | Moyenne | `font.missing()` les signale ; prévoir un repli vers une police du système |
| Formats figés trop tôt | Moyenne | Trancher les métadonnées en M1, avant tout fichier d'utilisateur |
| Code d'origine difficile à relire | Faible | Référence seulement ; porter par petites parties testées |

## Fichiers examinés

Tout `packages/`, `apps/`, `tools/`, `docs/`, les configurations et `legacy/README.md` ; dans `legacy/`, `noyau.js`, `onde.js` et `son.js` en grande partie, l'encodeur de `trait.js`, des extraits de `papier.js`. Dans les artefacts : `aide.json`, `perseo.js` (lettres et emblèmes), `arcado.html` (encodage des modules), extraits des autres pages.
