# Rapport M0 — Audit du dépôt

## 1. État

Terminé.

## 2. Travail réalisé

- Lecture du moteur, des modules d'origine et de leurs démonstrations accessibles.
- Recherche de `ecris()` et évaluation de la grille 4×6.
- Comparaison du code existant avec les critères de M1 à M4.
- Types, compilation et tests exécutés sur une copie neuve du dépôt.
- Aucune modification du moteur.

Audit complet : [SINUS_AUDIT.md](../SINUS_AUDIT.md). Résumé : [SINUS_CURRENT_STATE.md](../SINUS_CURRENT_STATE.md).

## 3. Fichiers

- **Créés :** `docs/SINUS_AUDIT.md`, `docs/SINUS_CURRENT_STATE.md`, `docs/DECISIONS.md`, `docs/OPEN_QUESTIONS.md`, `docs/ROADMAP_STATUS.md` et ce rapport.
- **Déplacés vers `docs/` :** `SINUS_ARCHITECTURE.md`, `SINUS_API.md`, `SINUS_BENCHMARK.md`, `SINUS_ROADMAP.md`, pour suivre les chemins de la spécification.
- **Modifiés :** `README.md` (liens) ; `SINUS_ROADMAP.md` ne garde que les limites et travaux restants, l'avancement étant suivi dans `ROADMAP_STATUS.md`.
- **Supprimés :** aucun.

## 4. Décisions techniques

D5 à D8 dans [DECISIONS.md](../DECISIONS.md). La principale est de garder le code écrit avant M0 et de combler ses écarts.

## 5. Tests

| Contrôle | Résultat |
|---|---|
| Types | Réussi |
| Compilation | Réussie |
| Tests | 50 exécutés, 50 réussis, 0 échec, 0 ignoré |
| Page de test | Produite |
| Tests d'images | Non exécutés : ils n'existent pas |
| Mesures sur téléphone | Non exécutées |

## 6. Problèmes et limites

- `ecris()` est introuvable ; son défaut supposé n'est pas confirmé.
- Certains modules hors dépôt n'ont été que parcourus : les auditer avant de s'en servir.
- Pas d'intégration continue, de tests d'images, de ligatures ni de métadonnées dans les formats.
- Vitesse sur téléphone inconnue.

## 7. Questions

Q1 (`ecris()`), Q2 (place du lecteur) et Q3 (licence) dans [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md). Aucune ne bloque M1.

## 8. Jalon suivant : M1

Prêt à commencer. Étapes proposées :

1. Ajouter au signal des métadonnées facultatives et définir la règle des champs inconnus.
2. Les enregistrer dans une version 2 du format Precision ; la version 1 reste lisible.
3. Écrire les règles d'extension : ce qui entre dans le Core, ce qui reste dans un module.
4. Interdire par un test que le Core dépende d'un module.
5. Lancer types, compilation et tests à chaque envoi sur GitHub.
6. Relire l'API publique, puis produire le rapport M1.

## 9. GitHub

- Branche : `claude/sinus-generative-engine-fasfkd`
- Commits : `d32a054` (Core), `91f9ff3` (Shape et Typography), `b1dfad5` (documents M0). Ce rapport est ajouté dans le commit suivant.
- Documents M0 enregistrés et poussés, vérifié sur le dépôt distant.
- Aucune pull request créée.
