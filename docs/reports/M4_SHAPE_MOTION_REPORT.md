# Rapport M4 — Formes et mouvement

## 1. État

Terminé.

| Critère | Résultat |
|---|---|
| Les formes combinent primitives et ondes | Oui : droites, angles et courbes exacts, puis déformation par des ondes |
| Le mouvement est reproductible | Oui : mêmes bits dans n'importe quel ordre, et après une copie JSON |
| Les modules restent indépendants du Core | Oui : le Core n'a pas changé et n'importe aucun module ; un test l'impose |

## 2. Travail réalisé

- **Shape :** lignes ouvertes, arcs, conversion sans perte, déformation par des ondes, calques.
- **Motion, nouveau :** position, rotation, échelle, déformation, transitions, horloges, combinaison de mouvements.
- **Démonstration :** `apps/motion`, un bateau qui suit exactement la hauteur et la pente de l'onde principale de la mer.
- **Mesures :** `npm run bench:motion`.

L'encodage, les transformations, les ellipses et les polygones existaient déjà et n'ont pas été refaits.

## 3. Fichiers

- **Créés :** `packages/motion/` ; `apps/motion/` ; `deform.ts`, `layers.ts` et `deform.test.ts` dans `packages/shape` ; ce rapport.
- **Modifiés, code :** `build.ts`, `geometry.ts` et `index.ts` dans Shape, par ajout seulement ; `architecture.test.ts` (Motion déclaré, contrôle étendu à Shape et Motion) ; `package.json`, `package-lock.json`, `tests.yml`.
- **Modifiés, documents :** README, architecture, API, mesures, décisions, état actuel, limites, état des jalons.
- **Supprimés :** aucun.

## 4. Décisions techniques

D18 et D19 dans [DECISIONS.md](../DECISIONS.md).

## 5. Tests

| Contrôle | Résultat |
|---|---|
| Copie neuve : installation, types, compilation, deux démonstrations | Réussis |
| Tests | 108 exécutés, 108 réussis, 0 échec, 0 ignoré |
| Démonstration dans Chromium, écrans large et étroit | Aucune erreur ; même instant, même image |
| Images de référence | 3 pour la scène, en plus des 13 de M3 |
| GitHub | Réussi (exécution 52279166422) |
| Mesures sur téléphone | Non exécutées |

## 6. Problèmes et limites

- Une forme déformée se recalcule à chaque image : environ 0,07 ms pour la scène de 10 calques, sans le dessin, sur un serveur.
- Quand des mouvements se combinent, toutes les déformations agissent avant les transformations.
- Animer un texte lettre par lettre demande d'assembler soi-même Typography et Motion.
- Audio et Composition n'appartiennent à aucun jalon de la spécification.

## 7. Questions

Aucune ne bloque le moteur. **Q5 bloque Lectio** : décider sous quelle forme il recevra Sinusengine. Q1 et Q3 restent ouvertes. Voir [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).

## 8. Prochain travail recommandé

M5 et M6 se font dans Lectio. Ici, dans l'ordre :

1. livrer le moteur en un paquet installable, une fois Q5 tranchée ;
2. commencer M7 pour la partie moteur : mesurer sur un vrai téléphone, puis optimiser ce qui le demande ;
3. planifier Composition, puis Audio.

## 9. GitHub

- Branche : `claude/sinus-generative-engine-fasfkd`
- Commit du code : `cfe27c1`, poussé et vérifié. Ce rapport est ajouté dans le commit suivant.
- Aucune pull request créée.
