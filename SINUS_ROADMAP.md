# Feuille de route

| Étape | État |
|---|---|
| 0. Audit | Fait |
| 1. Core | Écrit et testé ; mesures sur téléphone à faire |
| 2. Shape et Typography | À faire |
| 3. Lecteur PDF (PWA) | À faire |
| 4. Adaptation | À faire |
| 5. Studio et extensions | À faire |

## Étape 2

- Porter le décodeur puis l'encodeur `.sin` de `onde.js` et `trait.js`, comparés à l'original par des tests.
- Donner un numéro de version au format des formes.
- Produire les glyphes et automatiser la mesure d'erreur par rapport à la police.
- Mesurer sur un téléphone.

## Limites connues du Core

- `analyze` a un coût proportionnel à échantillons × harmoniques ; une FFT sera utile pour l'audio.
- `encodeCompact` en mode libre essaie beaucoup de réglages : environ 4 ms pour 32 ondes. À réserver à la préparation, pas à l'affichage.
- Le mode harmonique n'est reconnu que si les fréquences sont des multiples exacts de 1 ou de la plus basse. Un arrondi suffit à basculer en mode libre, plus lourd mais correct.
- Le registre de modules et les Web Workers de `noyau.js` ne sont pas portés : aucun paquet n'en a encore besoin.
