# Architecture

## Principes

- Le Core ne dépend de rien : ni paquet, ni DOM, ni application.
- Les dépendances vont dans un seul sens : applications → modules → Core.
- Un paquet n'est créé que lorsque son étape commence.
- `legacy/` est une référence, jamais importée par le code de production.

## Existant : `packages/core`

| Fichier | Contenu |
|---|---|
| `signal.ts` | Types, `wave`, échantillonnage |
| `operations.ts` | Composition, transformation, forme canonique, normalisation |
| `analyze.ts` | Échantillons vers ondes |
| `format.ts`, `bytes.ts` | Formats Precision et Compact |
| `legacy.ts` | Conversion depuis le code d'origine |

## Prévu

| Paquet | Dépend de |
|---|---|
| `packages/shape` : contours x(t), y(t), chaînes d'arcs, SVG | core |
| `packages/typography` : glyphes et mise en ligne | core, shape |
| `packages/reader-core` : texte, tempo, navigation | rien |
| `apps/reader` : PWA, extraction du texte par pdf.js | les précédents |

## Décisions

- **Fréquence en cycles**, comme dans la spécification. Le code d'origine compte en radians ; la conversion est explicite.
- **Un signal rend une valeur.** Un contour utilisera deux signaux, dans Shape.
- **Signaux immuables.** Aucune fonction ne modifie son argument.
- **La version appartient au format binaire**, pas au signal en mémoire.
- **Deux formats.** Precision est exact ; Compact est réduit, avec une erreur plafonnée et annoncée.
- **Glyphes par arcs de cosinus enchaînés** (méthode de `trait.js`) plutôt que par une seule série par contour : les angles restent nets. Voir les mesures.

## Format binaire, version 1

Petit-boutiste. `varuint` : 7 bits par octet, poids faible d'abord. Champs de bits : poids faible d'abord.

En-tête : `"SNS"`, version (1 octet), type (1 octet : 1 = Precision, 2 = Compact).

**Precision** : largeur 32 ou 64 (1 octet), nombre d'ondes (`varuint`), offset, puis f, a, p par onde.

**Compact** :

1. drapeaux (1 octet) : 1 = fréquences libres, 2 = amplitude au carré ;
2. bits par amplitude et par phase (1 octet) ; en mode libre, bits par fréquence (1 octet) ;
3. nombre d'ondes (`varuint`) ;
4. offset, amplitude maximale, fréquence de référence (3 × float64) ;
5. en mode harmonique, écarts entre rangs successifs (`varuint`) ;
6. par onde, à la suite en bits : fréquence (mode libre), amplitude, phase.

Avec `q` l'entier lu et `b` son nombre de bits : amplitude = max · x, où x = q / (2^b − 1), ou x² si le drapeau 2 est présent ; phase = 2π · q / 2^b ; fréquence libre = référence · q / (2^b − 1) ; fréquence harmonique = rang · référence.

Tout changement incompatible devra augmenter la version. Des tests figent les octets de la version 1.
