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
| `metadata.ts` | Informations libres jointes à un signal |
| `legacy.ts` | Conversion depuis le code d'origine |

## Existant : `packages/shape`

| Fichier | Contenu |
|---|---|
| `geometry.ts` | Contours exacts (droites, Bézier) |
| `encode.ts` | Contours vers ondes, porté de `trait.js` |
| `decode.ts`, `format.ts` | Lecture et format versionné |
| `shape.ts` | Formes en ondes : évaluer, transformer, simplifier, tracer |
| `build.ts` | Ellipse, arc, polygone, ligne ouverte ; contours exacts vers ondes sans perte |
| `deform.ts` | Déformation par des ondes qui traversent le plan |
| `layers.ts`, `svg.ts` | Calques, export SVG |

Droites, angles et courbes gardent leurs propres primitives (`PathContour`) ; seule la déformation est toujours une somme de sinus. L'étirement `strain` dit si une déformation peut replier la forme : sous 1, jamais.

## Existant : `packages/motion`

| Fichier | Contenu |
|---|---|
| `time.ts` | Pistes (signal et progression régulière), transitions, horloges |
| `motion.ts` | Position, rotation, échelle, déformation ; combinaison ; calques animés |

Un mouvement est une donnée, sans état ni horloge interne : l'instant est toujours donné par l'application. Deux mouvements qui partagent une horloge, ou les mêmes nombres, restent synchronisés.

## Existant : `packages/typography`

| Fichier | Contenu |
|---|---|
| `font.ts` | Fichier de police, glyphes, métriques, ancres, crénage |
| `layout.ts` | Lignes, paragraphes et ligatures ; chaque glyphe garde sa place dans le texte d'origine |
| `style.ts` | Cinq styles et ondulation |
| `render.ts` | Tracés en mémoire, Canvas 2D, SVG |

`apps/specimen` (lettres) et `apps/motion` (formes et mouvement) sont des démonstrations, pas des produits. `tools/` convertit et mesure les polices.

## Séparation avec Lectio

Sinusengine est un moteur mathématique universel et indépendant. Lectio, le lecteur de documents, est un produit développé dans son propre dépôt GitHub.

| Ici | Dans Lectio |
|---|---|
| Ondes, formats, formes, typographie, mouvement | Import de PDF, extraction du texte, colonnes, titres, tableaux |
| Mise en page d'un texte donné | Navigation, RSVP, tempo, profils de lecture |
| Pages de démonstration du moteur | Interface, installation, hors ligne, essais avec des lecteurs |

- Lectio dépend du moteur ; le moteur ne connaît pas Lectio.
- Un besoin de Lectio n'entre ici que s'il est utile à d'autres applications.
- `legacy/papier.js`, qui lit les courbes d'un PDF, reste une archive de référence : aucun code ne l'utilise.

## Frontières et extensions du Core

Des tests font respecter les dépendances permises, l'absence de page web, de hasard et d'horloge dans le Core, et la liste de ses exports.

**Entre dans le Core** ce qui sert à au moins deux modules, se décrit par des nombres et donne toujours le même résultat. **Reste dans un module** ce qui parle de lettres, de formes, de sons ou d'écran.

Pour étendre sans casser :

| Besoin | Moyen |
|---|---|
| Joindre une information sans effet sur la courbe | `metadata`, avec une clé par outil (par exemple `{ "studio": { … } }`) |
| Autre façon de produire des valeurs (enveloppe, bruit, fréquence variable) | Nouveau type et nouvelles fonctions à côté de `SinusSignal`, sans modifier `SinusWave` |
| Géométrie, texte ou son | Module spécialisé qui utilise les signaux du Core |
| Nouvelle donnée dans un fichier Precision | Nouveau bloc : numéro pair s'il peut être ignoré, impair s'il est indispensable |

## Décisions

- **Fréquence en cycles**, comme dans la spécification. Le code d'origine compte en radians ; la conversion est explicite.
- **Un signal rend une valeur.** Un contour utilise deux signaux, dans Shape. `arcSignal` relie un arc au Core ; le tracé passe par un calcul équivalent plus rapide.
- **Signaux immuables.** Aucune fonction ne modifie son argument.
- **La version appartient au format binaire**, pas au signal en mémoire.
- **Deux formats.** Precision est exact ; Compact est réduit, avec une erreur plafonnée et annoncée.
- **Glyphes par arcs de cosinus enchaînés** (méthode de `trait.js`) plutôt que par une seule série par contour : les angles restent nets. Voir les mesures.

- **Encodeur vérifié par défaut.** L'original dépassait parfois sa tolérance ; `legacy: true` rend encore ses octets exacts.
- **Ondulation limitée.** Sa pente reste sous 0,5 : deux points d'une lettre ne peuvent pas se rejoindre, donc aucun trait ne se croise.

## Format binaire du Core

Petit-boutiste. `varuint` : 7 bits par octet, poids faible d'abord. Champs de bits : poids faible d'abord.

En-tête : `"SNS"`, version (1 octet : 1 ou 2 pour Precision, 1 pour Compact), type (1 octet : 1 = Precision, 2 = Compact).

**Precision** : largeur 32 ou 64 (1 octet), nombre d'ondes (`varuint`), offset, puis f, a, p par onde.

La **version 2** ajoute le nombre de blocs (`varuint`), puis pour chacun son numéro, sa longueur (`varuint`) et son contenu. Le bloc 2 contient les métadonnées, en JSON écrit en ASCII. Un lecteur ignore un bloc pair inconnu et refuse un bloc impair inconnu. Un bloc ignoré n'est pas réécrit si le signal est enregistré à nouveau.

Un signal sans métadonnées est toujours écrit en version 1. Les fichiers de version 1 restent lisibles.

**Compact** :

1. drapeaux (1 octet) : 1 = fréquences libres, 2 = amplitude au carré ;
2. bits par amplitude et par phase (1 octet) ; en mode libre, bits par fréquence (1 octet) ;
3. nombre d'ondes (`varuint`) ;
4. offset, amplitude maximale, fréquence de référence (3 × float64) ;
5. en mode harmonique, écarts entre rangs successifs (`varuint`) ;
6. par onde, à la suite en bits : fréquence (mode libre), amplitude, phase.

Avec `q` l'entier lu et `b` son nombre de bits : amplitude = max · x, où x = q / (2^b − 1), ou x² si le drapeau 2 est présent ; phase = 2π · q / 2^b ; fréquence libre = référence · q / (2^b − 1) ; fréquence harmonique = rang · référence.

**Pertes.** Precision 64 est exact. Precision 32 arrondit chaque valeur à environ 7 chiffres. Compact annonce son erreur maximale dans `maxError` ; il réordonne et fusionne les ondes.

**Ondes de 3 octets, expérimental.** Hérité du code d'origine, sans en-tête ni version : fréquence entière en radians (0 à 255), amplitude 1,6·(q/255)², phase q/256 de tour. À utiliser pour échanger avec `legacy/` ; Compact convient mieux au stockage, car il porte sa version et accepte toutes les fréquences.

**Précision des calculs.** L'écart de `sample` est au plus d'environ (2π·|f·t| + 40)·2⁻⁵³ fois la somme des amplitudes. Des tests le vérifient contre un calcul de phase exact, jusqu'à t = 10⁹ et jusqu'à 10 000 ondes. Pour de très longues durées, ramener t près de 0 avec `timeShift`.

**Reproductibilité.** Mêmes entrées, mêmes bits sur un même moteur JavaScript. `Math.sin` peut différer au dernier bit d'un navigateur à l'autre : ne pas comparer deux appareils bit à bit.

Tout changement incompatible devra augmenter la version. Des tests figent les octets de chaque version.

## Formes et polices, version 1

**Forme** : `"SNH"`, version, unité (float64), puis un groupe de tracés identique à celui des fichiers `.sin` d'origine.

**Groupe de tracés** : nombre de contours (`varuint`), puis pour chacun un octet de type (0 = série, 2 = arcs fermés, 3 = arcs ouverts). Les coordonnées sont sur 16 bits, poids fort d'abord, de −1 à 3 unités.

- *Arcs* : nombre (`varuint`), départ, puis par arc l'arrivée, un octet (termes en x × 16 + termes en y) et un octet par terme. Avec q = (octet − 128) / 127, le terme vaut q·|q| · 2 · corde ; il s'ajoute à cos(kπt), k partant de 2.
- *Série* : centre, échelle − 1, nombre d'ondes en x et en y, puis 3 octets par onde (fréquence, amplitude, phase).

**Police** : `"SNF"`, version (1, ou 2 s'il y a des ligatures), nom, licence, corps, unité, cinq métriques, glyphes (chasse, longueur, groupe de tracés), table des caractères, puis crénage par classes. Les champs sont écrits dans l'ordre de `encodeFont`. Détail dans [SINUS_GLYPH_SPEC.md](SINUS_GLYPH_SPEC.md).
