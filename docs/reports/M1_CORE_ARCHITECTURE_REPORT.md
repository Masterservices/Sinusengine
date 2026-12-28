# Rapport M1 — Architecture du Core

## 1. État

Terminé.

| Critère | Résultat |
|---|---|
| Core utilisable seul | Oui : aucune dépendance, contrôlé par un test ; importé et exécuté après compilation |
| Comportement mathématique documenté | Oui : [SINUS_API.md](../SINUS_API.md) et [SINUS_ARCHITECTURE.md](../SINUS_ARCHITECTURE.md) |
| Tests réussis | Oui : 60 sur 60 |
| Fonctions existantes préservées | Oui : les tests d'avant M1 passent encore ; voir la compatibilité plus bas |

## 2. Travail réalisé

- Métadonnées facultatives sur un signal, validées et conservées par le format Precision.
- Version 2 de Precision, extensible par blocs numérotés.
- Règles écrites pour étendre le Core.
- Tests des dépendances entre paquets, du contenu du Core et de la liste de ses exports.

L'API, les types, la précision et la validation existaient avant M1 ; ils ont été relus et gardés.

## 3. Fichiers

- **Créés :** `metadata.ts`, `metadata.test.ts` et `architecture.test.ts` dans `packages/core` ; ce rapport.
- **Modifiés :** `signal.ts` (champ `metadata`), `operations.ts` (le garder), `format.ts` (version 2), `index.ts` (exports), `format.test.ts` (la version inconnue testée est maintenant la 3) ; documents de `docs/`.
- **Supprimés :** aucun.

## 4. Décisions techniques

D9 à D11 dans [DECISIONS.md](../DECISIONS.md). Le nombre de blocs est écrit dans le fichier : sans lui, une coupure juste avant les métadonnées passait inaperçue.

## 5. Tests

| Contrôle | Résultat |
|---|---|
| Types et compilation, sur une copie neuve | Réussis |
| Tests | 60 exécutés, 60 réussis, 0 échec, 0 ignoré |
| Violation volontaire des frontières | Bien refusée par les tests |
| Fichiers d'avant M1 relus, et fichiers sans métadonnées lus par l'ancien code | Réussi, essai ponctuel |
| Mesures de vitesse | Non relancées : les calculs n'ont pas changé |

## 6. Problèmes et limites

- Un fichier avec métadonnées est refusé, avec un message clair, par le code d'avant M1.
- Le format Compact ne garde pas les métadonnées ; additionner des signaux non plus.
- Un bloc inconnu ignoré à la lecture n'est pas réécrit.
- `wave`, `sample`, `sampleRange`, `compose` et `transform` ne vérifient pas les paramètres des ondes, par souci de vitesse ; `assertFinite` permet de le faire.
- Les tests ne se lancent pas encore automatiquement sur GitHub.

## 7. Questions

Q1 (`ecris()`), Q3 (licence) et Q4 (tests automatiques) dans [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md). Aucune ne bloque M2. Q2 est résolue.

## 8. Jalon suivant : M2

Prêt à commencer. Il reste à :

1. écrire le format expérimental de 3 octets par onde, à côté de Compact ;
2. automatiser la mesure de ses pertes, et les comparer à celles de Compact ;
3. vérifier la stabilité numérique avec beaucoup d'ondes et de longues durées ;
4. mettre à jour les mesures, puis produire le rapport M2.

## 9. GitHub

- Branche : `claude/sinus-generative-engine-fasfkd`
- Commit du code : `bf2e747`, poussé et vérifié sur le dépôt distant. Ce rapport est ajouté dans le commit suivant.
- Aucune pull request créée.
