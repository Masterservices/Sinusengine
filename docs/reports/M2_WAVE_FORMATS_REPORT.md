# Rapport M2 — Ondes et formats

## 1. État

Terminé.

| Critère | Résultat |
|---|---|
| Résultats reproductibles | Oui : mêmes entrées, mêmes bits, testé sur un même moteur JavaScript |
| Limites de précision documentées | Oui : [SINUS_ARCHITECTURE.md](../SINUS_ARCHITECTURE.md), vérifiées par des tests |
| Formats validés dans les deux sens | Oui : Precision, Compact et 3 octets |
| Aucune erreur numérique inexpliquée | Oui : l'écart observé suit la limite calculée |

## 2. Travail réalisé

- `encodeLegacyWaves` : écriture du format expérimental de 3 octets, avec erreur garantie. `onde.js`, non modifié, relit ces octets.
- Mesures automatisées des pertes et des tailles.
- Référence de calcul exacte, pour contrôler la précision sur de longues durées et jusqu'à 10 000 ondes.
- Tests lancés sur GitHub à chaque envoi.

Génération, composition, transformation, Precision et Compact existaient déjà et sont inchangés.

## 3. Fichiers

- **Créés :** `stability.test.ts`, `exact.ts`, `formats.bench.ts` dans `packages/core` ; `.github/workflows/tests.yml` ; ce rapport.
- **Modifiés :** `legacy.ts` (écriture des 3 octets), `format.ts` (calculs de quantification partagés, sans changement de résultat), `index.ts`, deux fichiers de tests, `package.json`, documents.
- **Supprimés :** aucun.

## 4. Décisions techniques

D12 et D13 dans [DECISIONS.md](../DECISIONS.md). Le format de 3 octets reste réservé aux échanges avec l'ancien code : à garantie égale, Compact occupe autant par onde, plus un en-tête de 28 à 29 octets, et accepte toutes les fréquences.

## 5. Tests

| Contrôle | Résultat |
|---|---|
| Tests en local | 67 exécutés, 67 réussis, 0 échec, 0 ignoré |
| GitHub : installation, types, compilation, tests, page de test | Réussi (exécution 52275082629) |
| Mesures | Relancées, dans [SINUS_BENCHMARK.md](../SINUS_BENCHMARK.md) |

## 6. Problèmes et limites

- L'audit affirmait que le calcul restait précis à t = 10⁹. C'était trop optimiste pour des fréquences quelconques : l'erreur y atteint 2·10⁻⁵ de l'amplitude. L'audit est corrigé.
- `Math.sin` peut différer au dernier bit d'un navigateur à l'autre.
- `analyze` reste lent pour de longs sons ; une FFT est à prévoir avec le module Audio.
- Aucune mesure sur téléphone.

## 7. Questions

Q1 (`ecris()`) et Q3 (licence) dans [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md). Aucune ne bloque M3.

## 8. Jalon suivant : M3

Prêt à commencer. Il reste à :

1. gérer les ligatures (« fi », « fl »…) sans modifier le texte ;
2. automatiser des tests d'images ;
3. évaluer la grille 4×6 comme style de titre ;
4. rédiger la spécification des données de glyphes ;
5. relever les mesures sur téléphone, avec l'aide de l'utilisateur.

## 9. GitHub

- Branche : `claude/sinus-generative-engine-fasfkd`
- Commit du code : `eac31e5`, poussé et vérifié. Ce rapport est ajouté dans le commit suivant.
- Aucune pull request créée.
