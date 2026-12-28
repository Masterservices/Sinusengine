# Rapport M3 — Typographie

## 1. État

Terminé.

| Critère | Résultat |
|---|---|
| Le texte reste intact | Oui : chaque glyphe renvoie à ses caractères d'origine, ligatures comprises |
| Les glyphes se transforment localement | Oui : chaque point se déplace selon sa place |
| Le rendu est stable | Oui : 13 images de référence, comparées à chaque envoi |
| Les limites sont documentées | Oui : [SINUS_ROADMAP.md](../SINUS_ROADMAP.md) |

Le moteur de texte, les accents, le crénage et les cinq styles existaient avant ce jalon et n'ont pas été refaits.

## 2. Travail réalisé

- Correction de la décision D9 et séparation documentée avec Lectio (D14).
- Ligatures : 14 dans Literata (« fi », « ffl », « Th »…). Inter, dans la version utilisée, n'en contient pas.
- Tests d'images sans navigateur, et preuve qu'ils détectent un petit défaut.
- Évaluation chiffrée de la grille 4×6 : non intégrée.
- Spécification des données de glyphes.

## 3. Fichiers

- **Créés :** `docs/SINUS_GLYPH_SPEC.md`, `tools/images.ts`, `packages/typography/test/images.test.ts`, 13 images dans `packages/typography/test/images/`, ce rapport.
- **Modifiés, code :** `font.ts` (ligatures, version 2), `layout.ts` (option `ligatures`), `index.ts`, `typography.test.ts`, `tools/build-fonts.ts`, `fonts/literata.snf`, `package.json`, `.gitignore`.
- **Modifiés, documents :** README, architecture, API, audit (une note), mesures, décisions, état actuel, questions, limites, état des jalons.
- **Supprimés :** aucun.

## 4. Décisions techniques

D14 à D17 dans [DECISIONS.md](../DECISIONS.md).

**Changement visible :** le style calligraphique affiche maintenant les ligatures de Literata. Les quatre autres styles écartent les lettres et gardent leur aspect ; `ligatures: true` les active.

## 5. Tests

| Contrôle | Résultat |
|---|---|
| Tests au commit du code | 86 exécutés, 86 réussis, 0 échec |
| GitHub | Réussi (exécution 52278452850) |
| 231 anciens glyphes de Literata et leur crénage | Identiques à avant, essai ponctuel |
| Traceur logiciel face à Chromium, 10 images | Écart moyen de 0,45 à 0,64 sur 255, essai ponctuel |
| Mesures sur téléphone | Non exécutées ; elles ne font pas partie des critères de M3 |

## 6. Problèmes et limites

- `literata.snf` passe de 43 315 à 47 921 octets. Compressé, il dépasse de peu le WOFF d'origine (25 400 contre 25 100), qui contient plus de glyphes.
- Une ligature se dessine d'un bloc : une seule de ses lettres ne peut pas être mise en valeur.
- Manquent toujours : « Ÿ », une partie de l'Europe centrale, les écritures non latines et de droite à gauche.
- Les images testent la forme, pas le confort de lecture.

## 7. Questions

Q1 (`ecris()`), Q3 (licence) et Q5 (livraison à Lectio) dans [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md). Aucune n'a bloqué ce jalon.

## 8. Jalon suivant

M4, réalisé dans la même session : [rapport M4](M4_SHAPE_MOTION_REPORT.md).

## 9. GitHub

- Branche : `claude/sinus-generative-engine-fasfkd`
- Commit du code : `7bf2bd2`, poussé et vérifié. Ce rapport est ajouté dans un commit ultérieur.
- Aucune pull request créée.
