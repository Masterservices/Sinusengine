# Feuille de route

| Étape | État |
|---|---|
| 0. Audit | Fait |
| 1. Core | Écrit et testé ; mesures sur téléphone à faire |
| 2. Shape et Typography | Écrits et testés ; mesures sur téléphone et test de lisibilité auprès de lecteurs à faire |
| 3. Lecteur PDF (PWA) | À faire |
| 4. Adaptation | À faire |
| 5. Studio et extensions | À faire |

## Reste à faire pour l'étape 2

- Relever les mesures sur un vrai téléphone, puis décider s'il faut un cache d'images des mots.
- Faire lire de vrais lecteurs : les tests automatiques vérifient la forme des lettres, pas le confort de lecture.

## Étape 3

- Extraire le texte des PDF, repérer colonnes, titres, paragraphes et listes.
- Naviguer par phrase et par paragraphe.
- Afficher le rendu classique et le rendu Sinus.

## Limites connues de Shape et Typography

- Animer une page entière est coûteux : à réserver à un mot ou à quelques lignes.
- Polices : jeu latin de base, graisse normale. Il manque par exemple « Ÿ » et une partie de l'Europe centrale.
- Pas de ligatures, d'écriture de droite à gauche ni de césure automatique ; les traits d'union conditionnels sont respectés.
- Un accent combinant sans lettre composée équivalente est posé sans ancrage précis.
- Le style calligraphique penche et ondule les lettres ; il ne crée pas de pleins et de déliés.
- Les fichiers `.sin` complets (couleurs, dégradés, découpes, plume) ne sont pas encore lus.

## Limites connues du Core

- `analyze` a un coût proportionnel à échantillons × harmoniques ; une FFT sera utile pour l'audio.
- `encodeCompact` en mode libre essaie beaucoup de réglages : environ 4 ms pour 32 ondes. À réserver à la préparation, pas à l'affichage.
- Le mode harmonique n'est reconnu que si les fréquences sont des multiples exacts de 1 ou de la plus basse. Un arrondi suffit à basculer en mode libre, plus lourd mais correct.
- Le registre de modules et les Web Workers de `noyau.js` ne sont pas portés : aucun paquet n'en a encore besoin.
