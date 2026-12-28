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

## Existant : `packages/shape`

| Fichier | Contenu |
|---|---|
| `geometry.ts` | Contours exacts (droites, Bézier) |
| `encode.ts` | Contours vers ondes, porté de `trait.js` |
| `decode.ts`, `format.ts` | Lecture et format versionné |
| `shape.ts` | Formes en ondes : évaluer, transformer, simplifier, tracer |
| `build.ts`, `svg.ts` | Ellipse, polygone, export SVG |

## Existant : `packages/typography`

| Fichier | Contenu |
|---|---|
| `font.ts` | Fichier de police, glyphes, métriques, ancres, crénage |
| `layout.ts` | Lignes et paragraphes ; chaque glyphe garde sa place dans le texte d'origine |
| `style.ts` | Cinq styles et ondulation |
| `render.ts` | Tracés en mémoire, Canvas 2D, SVG |

`apps/specimen` est une page de test, pas un produit. `tools/` convertit et mesure les polices.

## Prévu

| Paquet | Dépend de |
|---|---|
| `packages/reader-core` : texte, tempo, navigation | rien |
| `apps/reader` : PWA, extraction du texte par pdf.js | les précédents |

## Décisions

- **Fréquence en cycles**, comme dans la spécification. Le code d'origine compte en radians ; la conversion est explicite.
- **Un signal rend une valeur.** Un contour utilise deux signaux, dans Shape. `arcSignal` relie un arc au Core ; le tracé passe par un calcul équivalent plus rapide.
- **Signaux immuables.** Aucune fonction ne modifie son argument.
- **La version appartient au format binaire**, pas au signal en mémoire.
- **Deux formats.** Precision est exact ; Compact est réduit, avec une erreur plafonnée et annoncée.
- **Glyphes par arcs de cosinus enchaînés** (méthode de `trait.js`) plutôt que par une seule série par contour : les angles restent nets. Voir les mesures.

- **Encodeur vérifié par défaut.** L'original dépassait parfois sa tolérance ; `legacy: true` rend encore ses octets exacts.
- **Ondulation limitée.** Sa pente reste sous 0,5 : deux points d'une lettre ne peuvent pas se rejoindre, donc aucun trait ne se croise.

## Format binaire du Core, version 1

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

## Formes et polices, version 1

**Forme** : `"SNH"`, version, unité (float64), puis un groupe de tracés identique à celui des fichiers `.sin` d'origine.

**Groupe de tracés** : nombre de contours (`varuint`), puis pour chacun un octet de type (0 = série, 2 = arcs fermés, 3 = arcs ouverts). Les coordonnées sont sur 16 bits, poids fort d'abord, de −1 à 3 unités.

- *Arcs* : nombre (`varuint`), départ, puis par arc l'arrivée, un octet (termes en x × 16 + termes en y) et un octet par terme. Avec q = (octet − 128) / 127, le terme vaut q·|q| · 2 · corde ; il s'ajoute à cos(kπt), k partant de 2.
- *Série* : centre, échelle − 1, nombre d'ondes en x et en y, puis 3 octets par onde (fréquence, amplitude, phase).

**Police** : `"SNF"`, version, nom, licence, corps, unité, cinq métriques, glyphes (chasse, longueur, groupe de tracés), table des caractères, puis crénage par classes. Les champs sont écrits dans l'ordre de `encodeFont`.
