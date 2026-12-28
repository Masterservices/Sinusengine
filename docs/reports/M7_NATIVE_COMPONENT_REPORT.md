# M7, phase 3 : composant Android natif, prototype

Expérience limitée à la démonstration. Suite de [l'affichage Android, une expérience à la fois](M7_RENDERING_PHASES_REPORT.md).

## 1. Objectif

Vérifier si un composant Kotlin peut animer la phrase à **30 images par seconde stables** sur le Huawei MAO-LX9N (Android 12).

Point de départ, mesuré par l'utilisateur sur ce téléphone :

| Phrase | Images par seconde |
|---|---|
| Version d'origine | 8 |
| Optimisations 1a + 1b + 1c | 17 |
| Affichage seul d'images prêtes | environ 25 |

**État : objectif atteint sur le Huawei** avec la version `ded36d6`, sur des essais de 6 secondes. Mesuré par l'utilisateur : phrase 50 à 54 images par seconde, contre 14 avec la méthode actuelle ; seconde la plus lente 43 à 49 ; bateau et mot 60 ; 0 pixel différent. La durée et les textes longs font l'objet d'un [autre rapport](M7_NATIVE_LIMITS_REPORT.md). Le résultat du calcul en avance (phase 2) sur ce téléphone n'a pas été transmis : son gain propre n'est pas établi, et il n'est pas combiné au composant.

## 2. Travail réalisé

| Étape | Méthode actuelle | Composant natif |
|---|---|---|
| Points | Recalculés en JavaScript | Reçus une seule fois : 249 Ko pour la phrase |
| Envoyé à chaque image | Environ 95 000 caractères | **8 nombres** pour la phrase et le mot, 70 pour le bateau |
| Déplacement et arrondi | JavaScript | Kotlin, mêmes opérations dans le même ordre |
| Tracé | Texte écrit, transmis, relu | Construit directement à partir des nombres |
| Dessin | Une image neuve à chaque fois | Mêmes réglages, image réutilisée |

Les 8 nombres viennent de JavaScript : la formule de l'onde n'existe donc qu'à un endroit. Le composant combine les sinus et cosinus déjà calculés, comme le fait le moteur.

### Les trois modes mesurés

| Mode | Contenu |
|---|---|
| **A** | Méthode actuelle, 1a + 1b + 1c |
| **B** | Composant natif, animation complète |
| **C** | Affichage seul d'images prêtes, par react-native-svg |

Pour chaque scène : A, B, C, puis C, B, A, 6 secondes chacun. Une mesure sur deux part de la fin.

Le bouton relève aussi, pour chaque mode, ce qui était demandé :

- **Régularité :** images de la seconde la plus lente, plus longue attente, part des attentes d'au moins trois rafraîchissements. Calculée sur les images réellement affichées par Android.
- **Durées :** calcul, envoi, préparation Android, dessin, envoi à l'écran.
- **Mémoire :** Java et Hermes, nettoyages, et nettoyages qui bloquent.

**Lecture de l'objectif :** « 30 stables » est atteint pour la phrase si B donne au moins 30 images par seconde, et si sa seconde la plus lente reste à 29 ou 30, dans les deux passages. L'écart d'une image vient du découpage en secondes.

### Fidélité, vérifiée aussi sur votre téléphone

Avant de mesurer, l'application compare elle-même :

1. chaque coordonnée calculée par le composant à celle de la version d'origine ;
2. chaque pixel du dessin de B à celui de A, à trois instants par scène.

### Retour automatique

Si le composant échoue, la méthode actuelle reprend et la raison s'affiche. Un essai provoque cette panne.

## 3. Fichiers créés

- `apps/mobile/modules/sinus-drawing/` : le composant (`Drawing.kt` calcule, `SinusDrawingView.kt` dessine, `SinusDrawingModule.kt` reçoit les données et compare les pixels).
- `apps/mobile/src/nativeScene.ts` : prépare les points et vérifie les coordonnées.
- `apps/mobile/src/nativeDrawing.ts` : chargement, contrôle, retour à la méthode actuelle.

## 4. Fichiers modifiés

- `apps/mobile/src/Speed.tsx`, `Viewer.tsx`, `Picture.tsx`, `player.ts`, `App.tsx`, `methods.ts`, `frameTimes.ts`.
- `apps/mobile/modules/frame-times/` : instant d'affichage de chaque image.
- `tools/check-apk.ts`, `tools/mobile.test.ts`, `tools/player.test.ts`.

**Aucun changement** dans `packages/`, `fonts/`, les polices ou les ligatures. Le composant n'est pas dans le package public. Lectio n'a pas été touché. Pas de Skia.

## 5. Tests et résultats

| Contrôle, version `ded36d6` | Résultat |
|---|---|
| Moteur, paquet, calcul en avance | 113 sur 113, 6 sur 6, 5 sur 5 |
| Expo 54 et 58 avec Hermes, coordonnées des trois scènes à 25 instants comprises | 7 sur 7 chacun |
| Coordonnées calculées par le composant, Android 10 et 15 simulés | 51 180 sur 51 180 identiques |
| Pixels calculés dans l'application, A contre B | **0 différent sur 1 673 280** par scène |
| Captures d'écran : quatre méthodes, trois scènes, deux instants | **0 pixel différent** |
| Panne provoquée | Méthode actuelle reprise, même image, aucune fermeture |
| iPhone simulé | Réussi, le composant y est annoncé absent |

### Vitesse sur Android simulés, à ne pas confondre avec le Huawei

Phrase, images par seconde, deux passages. Entre parenthèses, la seconde la plus lente.

| Mode | Android 10 simulé | Android 15 simulé |
|---|---|---|
| A | 19 (16) puis 20 (18) | 28 (25) puis 28 (24) |
| **B** | **26 (24) puis 26 (25)** | **30 (24) puis 32 (29)** |
| C | 22 (20) puis 23 (20) | 30 (27) puis 31 (28) |

**30 images par seconde stables ne sont pas atteintes sur ces simulateurs.** Ils plafonnent : le bateau et le mot n'y dépassent pas 34, même en affichage seul.

Phrase, durées médianes sur Android 15 simulé, premier passage :

| | A | B |
|---|---|---|
| Calcul et écriture du texte, JavaScript | 8,1 ms | moins de 0,1 ms |
| Application par React Native | 7,4 ms | 0,8 ms, calcul et tracé du composant compris |
| Dessin | 5,4 ms | 3,7 ms |
| Mémoire Hermes par image | 1 079 Ko | 5 Ko |
| Mémoire Java par image | 1 846 Ko | 64 Ko |
| Nettoyages Java en 6 secondes | 38 | 2 |

Coût payé une seule fois en B pour la phrase : 30 à 65 ms de préparation selon le passage, moins de 1 ms d'envoi.

### Non exécuté

- Chauffe, batterie et animation de plusieurs minutes.

## 6. Problèmes et limites

- **Aucune différence de rendu trouvée**, mais la preuve porte sur deux simulateurs, à la même densité d'écran. Le Huawei a sa propre densité : sa comparaison de pixels fera foi.
- **Deux gains sont réunis en B :** ne plus passer par du texte, et réutiliser l'image. Le composant ne les mesure pas séparément.
- **C n'est pas un plafond pour B :** C fait encore passer du texte. B peut donc le dépasser, comme sur Android 10 simulé.
- Le dessin reste fait par le processeur, comme dans react-native-svg, pour garder les mêmes pixels. Si l'envoi à l'écran domine sur le Huawei, le composant ne le réduira pas.
- L'APK contient une copie de react-native-svg avec un chronomètre. Limites des instruments : [rapport précédent](M7_RENDERING_PHASES_REPORT.md#limites-des-instruments).
- Le cadre est fixé à 800 × 450 : c'est un prototype, pas un composant réutilisable.

## 7. Questions

Q8 dans [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md) : la phrase tient-elle 30 images par seconde en B sur le Huawei ?

## 8. Prochain travail recommandé

1. Mesurer sur le Huawei, deux fois : [marche à suivre](../../apps/mobile/README.md).
2. Écrire les résultats ici, puis décider de garder, modifier ou abandonner le composant.
3. Rien n'est à intégrer au moteur ou à Lectio avant cette décision.

## 9. GitHub

- **Commits :** `7de8035` (première écriture), `aefd209` (retrait, le temps des phases 1 et 2), `ded36d6` (remise en place, trois modes, comparaison des pixels ; commit de l'APK).
- **Compilation :** [GitHub Actions 52354862170](https://github.com/Masterservices/Sinusengine/actions/runs/52354862170)
- **APK :** [sinus-demo-ded36d6.apk](https://github.com/Masterservices/Sinusengine/actions/runs/52354862170/artifacts/18076102526), 54 283 707 octets, disponible jusqu'au 28 mars 2027.
- **SHA-256 :** `d018b32734d29ec6013dac69455657eedfbae03b79ff03532049443961e92be9`
- **Signature :** clé d'essai publique d'Expo, la même que les APK précédents.

Branche `claude/sinus-generative-engine-fasfkd`. Aucun tag, aucune version, aucune pull request.
