# Données des glyphes

## Représentation

| Notion | Description |
|---|---|
| Glyphe | Un numéro, une chasse (largeur occupée), un tracé, une boîte et quatre ancres |
| Tracé | Contours fermés, chacun une suite d'arcs ou une série d'ondes. Voir [les formes](SINUS_ARCHITECTURE.md#formes-et-polices-version-1) |
| Repère | Unités de la police, y vers le bas, ligne de base à 0, départ de la lettre à x = 0 |
| Remplissage | Règle « nonzero » : le sens de parcours crée les trous |
| Ancres | `start` et `end` sur la ligne de base ; `top` et `bottom` au milieu du haut et du bas du tracé |
| Glyphe 0 | Dessin des caractères absents. Jamais dans une ligature |

## Fichier `.snf`

`varuint` : 7 bits par octet, poids faible d'abord. Entier signé `v` : 2v si v ≥ 0, sinon −2v − 1, en `varuint`.

1. `"SNF"`, version (1 octet) ;
2. nom, licence : longueur (`varuint`) et texte UTF-8 ;
3. corps, unité des tracés (`varuint`) ;
4. hauteur montante, descendante, interligne, hauteur d'x, hauteur des capitales (signés) ;
5. nombre de glyphes, puis par glyphe : chasse, longueur du tracé, tracé ;
6. nombre de caractères, puis par caractère, triés : écart avec le code précédent, numéro du glyphe ;
7. crénage : pour la gauche puis la droite, nombre de classes et classe de chaque glyphe ; puis les valeurs signées, une ligne par classe de gauche ;
8. **version 2 seulement** : nombre de ligatures, puis par ligature le nombre de glyphes, leurs numéros et celui du résultat.

Une police sans ligature est écrite en version 1. Un lecteur refuse une version plus récente que la sienne.

## Du texte aux glyphes

1. Le texte est découpé en groupes : une lettre et ses accents combinants. Il n'est jamais modifié.
2. Chaque groupe est normalisé en NFC **pour la recherche du glyphe seulement**.
3. Si elles sont demandées, les ligatures remplacent les suites de glyphes, la plus longue d'abord. Un accent supplémentaire, un signe invisible (U+200C), un trait d'union conditionnel ou un retour à la ligne les empêche.
4. Chaque glyphe placé garde `start` et `end` : `text.slice(start, end)` rend les caractères d'origine.

## Déformation

Un style agit sur chaque **point** du tracé, jamais sur la lettre entière : inclinaison, nombre d'harmoniques, facettes, puis ondulation. Le déplacement d'un point dépend de sa place : x ondule selon y, et y selon x. La pente reste sous 0,5, ce qui empêche les traits de se croiser.

## Évaluation de la grille 4×6

Table `GLY` du module `perseo.js` de Modulo, mesurée le 28 décembre 2026. Rien ne prouve qu'elle soit celle du prototype `ecris()` : voir [la recherche](ECRIS_SEARCH.md).

| Critère | Résultat |
|---|---|
| Signes | 38 : A à Z, 0 à 9, « - » et « ! » |
| Capitales, chiffres et ponctuation du français (70 signes choisis) | 38 présents, 32 absents : tous les accents et presque toute la ponctuation |
| Minuscules | Aucune |
| Signes identiques | « O » et « 0 » |
| Signes très proches (écart d'au plus une case) | D et O, D et 0, Q et 0, V et W, V et Y |
| Tracé | Lignes ouvertes d'épaisseur constante, et non des contours remplis |
| Ondulation | Aucune ; les points sont trop peu nombreux pour onduler sans redécoupage |

**Conclusion.** La grille ne respecte pas la règle « accents et ponctuation » : elle n'est pas intégrée. Elle garde un intérêt décoratif pour des mots courts en capitales. Shape sait représenter ses lignes ouvertes, si un tel style devenait utile.
