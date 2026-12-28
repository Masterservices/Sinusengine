# Plan d'intégration native

Audit et préparation. **Aucun code n'a été modifié. Aucune étape ci-dessous n'est autorisée.**

Audit fait sur la version `ded36d6`. Chaque constat est marqué **Vérifié** (code lu ou exécuté), **Mesuré** (par vous, sur le Huawei) ou **Hypothèse**.

## En bref

1. **Le prototype prouve la méthode.** Il n'est pas encore un composant réutilisable : cadre fixe, remplissages seulement, scènes préparées dans la démonstration.
2. **Recommandation : ne pas mettre de code natif dans le moteur.** Le moteur prépare les données, un paquet séparé les dessine.
3. **Une seule donnée, trois lecteurs :** Kotlin, Swift et JavaScript lisent la même scène préparée. Le retour à JavaScript garde ainsi la même image.
4. **iOS est faisable, mais rien n'y est prouvé.** Il faut un iPhone pour valider la vitesse. L'arrondi demande une précaution particulière.
5. **Le principal risque :** certaines animations changent le nombre de points. Le prototype ne les prend pas en charge, et doit les refuser clairement.

## 1. Résultats de départ

HUAWEI MAO-LX9N, Android 12, version `ded36d6`. **Mesuré**, valeurs transmises par l'utilisateur :

| Scène | Méthode actuelle | Composant natif |
|---|---|---|
| Bateau | non transmis | 60 images par seconde |
| Mot | non transmis | 60 |
| Phrase | 14 | **50 à 54**, seconde la plus lente 43 à 49 |

- 20 contrôles sur 20, 51 180 coordonnées identiques sur 51 180, 0 pixel différent sur les trois scènes.
- L'objectif de 30 images par seconde stables est atteint **sur ce téléphone et pour ces scènes**.
- La phrase n'atteint pas 60.

**Pas encore connu :** un autre téléphone, un texte plus long, plusieurs composants à la fois, dix minutes d'animation, la chaleur et la batterie.

## 2. Audit du composant actuel

### Ce qui est solide (Vérifié)

- **Données envoyées une fois**, validées à la réception : tailles, places, ordre des contours.
- **Formule de l'onde non recopiée en Kotlin.** JavaScript envoie cos φ et sin φ ; Kotlin additionne des produits déjà préparés.
- **Arrondi identique au moteur**, y compris près d'une égalité.
- **Scène et paramètres appliqués ensemble** : jamais une image à moitié changée.
- **Retour automatique** à l'ancienne méthode, essayé par une panne provoquée.

### Ce qui empêche une intégration telle quelle (Vérifié)

| N° | Constat | Conséquence | Fichier |
|---|---|---|---|
| A1 | Cadre fixé à 800 × 450 | Inutilisable ailleurs | `SinusDrawingView.kt` |
| A2 | Ni trait, ni opacité, alors que `Layer` les permet | Une scène avec trait serait dessinée sans lui, **sans erreur** | `nativeScene.ts` |
| A3 | Nombre de points supposé constant. Dans le moteur, il dépend de l'échelle et de la force de la déformation | Une échelle ou une amplitude animée donnerait un tracé différent du moteur | `nativeScene.ts`, `layers.ts` |
| A4 | La préparation du texte et la découpe des formes sont **recopiées** du moteur dans la démonstration | Si le moteur change, les deux divergent. Les tests le verraient, mais seulement pour ces trois scènes | `nativeScene.ts` |
| A5 | Seules les erreurs `Exception` sont rattrapées, pas le manque de mémoire à la création de l'image | L'application se fermerait | `SinusDrawingView.kt` |
| A6 | Les scènes vivent dans une liste globale, libérées par un délai d'une seconde. Rien ne la vide si JavaScript redémarre | Mémoire perdue ; une vue montée trop tard échoue | `SinusDrawingModule.kt`, `nativeDrawing.ts` |
| A7 | Un échec coupe le composant partout, jusqu'à la fermeture | Une scène fautive prive toutes les autres | `nativeDrawing.ts` |
| A8 | Entre la panne et la reprise, l'ancienne image reste ou le cadre est vide | Clignotement possible | `Viewer.tsx` |
| A9 | Outils de mesure et composant dans le même module | Code d'essai livré avec le composant | `SinusDrawingModule.kt` |
| A10 | Une couleur doit s'écrire `#rrggbb` ; le reste n'est pas refusé | Mauvaise couleur sans erreur | `nativeScene.ts` |
| A11 | Calcul, tracé et dessin se font sur le fil d'affichage | Un long texte bloquerait toute l'interface | `SinusDrawingView.kt` |

**Ordre de grandeur pour A11 (Hypothèse).** La phrase compte environ 7 300 points pour 61 caractères. À densité égale, une page de 2 000 caractères en aurait 33 fois plus. Le calcul et le tracé prenaient ensemble 0,7 ms sur Android 15 simulé : ils en prendraient plus de 20, sans le dessin. **Une page entière animée n'est donc pas un usage visé.**

## 3. Architecture proposée

### Où mettre le code natif

| Choix | Pour | Contre |
|---|---|---|
| a. Dans le moteur | Un seul paquet | Le moteur dépendrait d'Expo, d'Android et d'iOS, même pour un site web. Contraire à [l'architecture](SINUS_ARCHITECTURE.md) |
| **b. Paquet séparé, même dépôt** (recommandé) | Le moteur reste indépendant. Une application sans mobile n'embarque rien | Deux paquets dont il faut accorder les versions |
| c. Copie dans chaque application | Rien à livrer | Autant de copies à corriger que d'applications |

```
moteur (JavaScript pur)          paquet natif, séparé
  prépare la scène    ───────►   Kotlin   dessine sur Android
  calcule les paramètres ────►   Swift    dessine sur iOS
  écrit le tracé en texte ───►   secours  react-native-svg
```

Le moteur ne connaît jamais le paquet natif. Le paquet natif connaît le moteur.

### Contrat entre le moteur et le natif

Esquisse à discuter. Les noms peuvent changer, pas les règles.

```ts
/** Données pures : ni React, ni Expo, ni écran. Ne change jamais après sa création. */
interface PreparedScene {
  readonly contract: 1;                 // version du contrat
  readonly box: Box;                    // cadre (corrige A1)
  readonly fields: Float64Array;        // points au repos et parts de chaque onde
  readonly parts: Float64Array;         // place, nombre, décalage de chaque morceau
  readonly ends: Int32Array;            // fin de chaque contour
  readonly layers: Int32Array;          // ondes, morceaux, contours par calque
  readonly colors: Int32Array;
  readonly paramCount: number;
}

interface AnimatedScene {
  readonly prepared: PreparedScene;
  /** Écrit les paramètres de l'instant t. Seule partie appelée à chaque image. */
  paramsAt(t: number, out: Float64Array): void;
  /** Référence et secours : le tracé en texte, depuis les mêmes données. */
  pathData(params: Float64Array): string[];
}
```

Côté application, un seul composant, quel que soit l'appareil :

```tsx
<SinusView scene={scene} time={t} accessibilityLabel="…" onFallback={(e) => …} />
```

### Règles du contrat

1. **Rien de silencieux.** Trait, opacité, dégradé, nombre de points variable : la préparation échoue avec un motif, et l'application utilise JavaScript (corrige A2, A3, A10).
2. **Aucune formule en natif.** Le natif additionne, applique la transformation, arrondit, dessine.
3. **Ordre des opérations fixé par écrit.** Changer l'ordre d'une somme peut changer le dernier chiffre.
4. **Contrat versionné.** Une version inconnue du natif est refusée, puis dessinée en JavaScript.
5. **Ajouts seulement.** Une règle existante ne change qu'avec un nouveau numéro.

La préparation passerait de la démonstration au moteur (corrige A4). **C'est la seule modification prévue dans `packages/`**, et elle ajoute sans rien retirer. `AnimatedText` possède déjà ces données, mais les garde privées.

### Pas dans la première version

- Animation menée par le natif seul, sans JavaScript à chaque image. Elle résisterait mieux à un JavaScript occupé, mais il faudrait recopier l'horloge et les ondes en natif.
- Envoi des paramètres sans passer par React. À mesurer à part.
- Traits et opacité, sauf besoin confirmé.

## 4. iOS

### Équivalences

| Android | iOS | État |
|---|---|---|
| Module Expo en Kotlin | Module Expo en Swift, même interface JavaScript | **Vérifié** : disponible avec Expo 54 et 58 |
| `Path`, `Canvas`, `Bitmap` | `CGPath`, `CGContext` | **Vérifié** : react-native-svg dessine ainsi sur iOS |
| Densité appliquée aux points | Points logiques, échelle gérée par iOS | À traiter différemment |
| `FrameMetrics` | Aucun équivalent aussi détaillé dans l'application | `CADisplayLink` pour les images, Instruments pour le reste |

### Contraintes trouvées

- **Arrondi, le piège principal (Vérifié).** Quand un nombre tombe juste entre deux centièmes, le moteur écrit 0,125 → 0,13. Le formatage habituel du langage C, que Swift propose, donne 0,12. Il faut reprendre la règle du moteur, égalités comprises, et la tester.
- **Précision (Vérifié).** Sur iOS, react-native-svg lit les coordonnées en 32 bits avant de dessiner. Pour obtenir les mêmes pixels, Swift devra faire la même conversion.
- **Version d'iOS (Vérifié).** Expo 58 demande iOS 16.4 au minimum, Expo 54 demande iOS 15.1.
- **Écrans à 120 Hz (Vérifié en partie).** Le réglage nécessaire est posé par Expo. L'objectif de fluidité reste 60 : viser 120 doublerait l'effort.
- **Images identiques entre Android et iOS : impossible à promettre.** Les deux systèmes lissent les bords à leur façon. L'exigence juste est : mêmes coordonnées partout, et mêmes pixels que react-native-svg **sur chaque système**.

### Ce qu'il faut pour valider

- Un Mac pour compiler. GitHub en prête, mais un essai a déjà été annulé faute de machine disponible.
- **Un vrai iPhone** pour la vitesse, avec une signature Apple pour y installer l'application. Conditions et coût du compte Apple à vérifier au moment voulu.

Le composant n'est pas forcément nécessaire sur iOS. **Il faut d'abord mesurer la méthode actuelle sur un iPhone.** Si elle est déjà fluide, le Swift ne se justifie pas.

## 5. Cycle de vie, erreurs et retour à JavaScript

### Cycle de vie

| Moment | Comportement prévu |
|---|---|
| Création | La scène est vérifiée puis copiée une fois en natif. Elle devient un « objet partagé » d'Expo |
| Affichage | Plusieurs vues peuvent utiliser la même scène |
| Changement de scène | Scène et paramètres changent ensemble, dans la même image |
| Changement de taille | L'image de dessin est recréée ; les points restent |
| Arrière-plan | Plus aucun calcul. Au retour, l'image de l'instant courant, sans rattrapage |
| Retrait de la vue | Image de dessin libérée |
| Fin | Expo libère la scène quand JavaScript ne l'utilise plus, ou au redémarrage de JavaScript (corrige A6) |

L'objet partagé existe avec Expo 54 et 58, sur les deux systèmes (**Vérifié**). Sa libération dans nos cas reste à essayer. L'événement « vue détruite » n'existe que sur Android avec Expo 54 : il ne faut pas en dépendre sur iOS.

### Erreurs

| Code | Exemple | Portée |
|---|---|---|
| `INDISPONIBLE` | Expo Go, navigateur, module absent | Toute l'application, dès le départ |
| `CONTRAT_INCONNU` | Moteur plus récent que le natif | Toute l'application |
| `SCENE_NON_PRISE_EN_CHARGE` | Trait, points variables | Cette scène |
| `DONNEES_INVALIDES` | Taille fausse, nombre infini | Cette scène |
| `MEMOIRE` | Image impossible à créer | Cette vue |
| `DESSIN` | Erreur imprévue | Cette vue ; toute l'application après trois échecs |

Une erreur native ne doit jamais fermer l'application (corrige A5), ni couper les autres scènes (corrige A7).

### Retour à JavaScript

1. **Avant d'afficher :** si l'erreur est prévisible, JavaScript dessine dès la première image. Rien ne se voit.
2. **En cours d'animation :** la dernière image native reste visible jusqu'à la première image JavaScript (corrige A8).
3. **Même instant, mêmes données :** l'animation continue au même temps.
4. **Toujours signalé :** l'application reçoit le code. Rien n'est envoyé sur Internet.
5. **Plus lent, pas moins beau :** aucune baisse de qualité. Sur le Huawei, la phrase reviendrait vers 14 images par seconde. À l'application de décider si elle préfère alors une image fixe.

Dans **Expo Go**, ni ce composant ni aucun module natif du projet ne fonctionne : le retour à JavaScript y est la règle.

## 6. Tests

| Niveau | Contenu | Android | iOS |
|---|---|---|---|
| 1. Données | Scène préparée contre le moteur : formes, déformations, cinq styles, ligatures, deux polices | Node | Node |
| 2. Arrondi | Mêmes nombres écrits par le moteur et par le natif, égalités et négatifs compris, au moins un million de valeurs | JUnit | XCTest |
| 3. Coordonnées | Calculées par le natif, comparées à la référence | Simulateur | Simulateur |
| 4. Pixels | Natif contre react-native-svg, à trois densités, plusieurs tailles, texte coupé au bord | Simulateur, puis téléphone | Simulateur, puis iPhone |
| 5. Vie | 200 montages et démontages, rotation, arrière-plan, redémarrage de JavaScript, deux vues pour une scène | Simulateur | Simulateur |
| 6. Pannes | Une panne provoquée par code d'erreur | Simulateur | Simulateur |
| 7. Vitesse | Trois scènes, deux ordres | **Téléphone** | **iPhone** |
| 8. Durée | Dix minutes : vitesse au début et à la fin, chaleur, mémoire | **Téléphone** | **iPhone** |

- Les essais se font avec Expo 54 et Expo 58. Aujourd'hui, l'APK n'est compilé qu'avec Expo 58.
- Les fichiers de référence sont produits par le moteur et lus par Kotlin et Swift : une seule source de vérité.
- Un simulateur ne valide jamais la vitesse.

## 7. Étapes

Chaque étape demande votre accord. Une étape commence seulement quand la précédente a rempli ses critères.

| Étape | Travail | Fichiers concernés | Critères de validation |
|---|---|---|---|
| **0. Compléter les mesures** | Dix minutes sur le Huawei ; un texte plus long ; si possible un téléphone d'entrée de gamme et un iPhone avec la méthode actuelle | Démonstration seulement | Résultats écrits. Phrase à 30 ou plus après dix minutes, sans mémoire qui grimpe |
| **1. Contrat dans le moteur** | Préparation de scène en JavaScript pur, avec refus motivés | `packages/shape/src/`, `packages/typography/src/animate.ts`, leurs `index.ts` et tests, `docs/SINUS_API.md` | Les 113 tests actuels passent sans modification. 0 coordonnée différente. Aucune fonction existante changée |
| **2. Paquet Android** | Paquet séparé, corrections A1 à A11, outils de mesure à part | Nouveau dossier, par exemple `native/` ; `apps/mobile/` l'utilise ; `tools/build-package.ts` ; `.github/workflows/` | Tests 1 à 6 réussis avec Expo 54 et 58. Sur le Huawei : 0 pixel différent, phrase pas plus lente que `ded36d6` au-delà de la variation habituelle |
| **3. Décision iOS** | Comparer le besoin mesuré à l'étape 0 et le coût | Aucun | Décision écrite |
| **4. Paquet iOS**, si décidé | Swift, mêmes règles, mêmes fichiers de référence | Même paquet, dossier `ios/` ; `iphone.yml` | Tests 1 à 6 réussis. Sur un iPhone : 0 pixel différent de react-native-svg, phrase à 30 ou plus dans la seconde la plus lente |
| **5. Livraison** | Documentation, licences, versions | `docs/`, `LICENSE`, `release.yml` | Titulaire des droits confirmé (Q7). Votre accord explicite |

Lectio n'apparaît dans aucune étape. Son utilisation serait un travail séparé, dans son dépôt, après l'étape 5.

## 8. Dépendances

| Dépendance | Qui en a besoin | Remarque |
|---|---|---|
| Aucune | Le moteur | Inchangé |
| `expo`, `react`, `react-native` | Le paquet natif | Fournies par l'application, pas embarquées |
| `react-native-svg` | Le secours JavaScript | Licence MIT, déjà utilisée par la démonstration |
| Kotlin et Android SDK | Compilation Android | Déjà dans GitHub Actions |
| Swift et Xcode, sur Mac | Compilation iOS | Disponibilité des Mac de GitHub irrégulière |

Une application React Native sans Expo devrait installer les modules Expo. Skia n'est utilisé nulle part.

## 9. Risques

| Risque | Gravité | Probabilité | Réponse |
|---|---|---|---|
| Animation qui change le nombre de points, dessinée autrement que le moteur (A3) | Haute | Haute si la règle est oubliée | Refus à la préparation, test dédié |
| Trois lectures du contrat qui divergent avec le temps | Haute | Moyenne | Fichiers de référence communs, contrat versionné |
| Texte long qui bloque l'interface (A11) | Haute | Haute au-delà de quelques lignes | Mesure à l'étape 0, puis limite de points écrite et refusée au-delà |
| Fermeture par manque de mémoire (A5) | Haute | Faible | Rattrapage et essai de panne |
| Résultat propre au Huawei | Moyenne | Moyenne | Au moins un second téléphone Android |
| Chaleur et batterie | Moyenne | Inconnue | Essai de dix minutes |
| Expo ou react-native-svg changent leur dessin | Moyenne | Moyenne | Comparaison des pixels à chaque mise à jour |
| Arrondi Swift différent | Moyenne | Haute sans précaution | Test 2 avant tout dessin |
| Travail iOS inutile | Moyenne | Inconnue | Mesurer d'abord |
| Entretien de deux langages de plus | Moyenne | Certaine | Natif réduit à l'addition et au dessin |
| Droits non attribués | Bloquant pour la livraison | — | Q7 |

## 10. Décisions attendues

1. **Où vivra le natif ?** Recommandé : un paquet séparé, dans ce dépôt.
2. **Jusqu'où va la première version ?** Recommandé : remplissages seulement, nombre de points fixe, quelques lignes de texte.
3. **iOS maintenant ou après mesure ?** Recommandé : après mesure de la méthode actuelle sur un iPhone.
4. **Autoriser l'étape 0 ?** Elle ne touche que la démonstration.

D'ici là, le prototype reste dans la démonstration, à côté de la méthode actuelle.
