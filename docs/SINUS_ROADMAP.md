# Limites connues et travaux restants

L'avancement par jalon (M0 à M8) est suivi dans [ROADMAP_STATUS.md](ROADMAP_STATUS.md), qui remplace l'ancien découpage en étapes.

## Typography

- `ecris()` : besoin partiellement non satisfait. Le moteur ne règle pas séparément les parties d'une lettre. Voir [la recherche](ECRIS_SEARCH.md).
- Relever les mesures sur un vrai téléphone, puis décider s'il faut un cache d'images des mots.
- Les tests vérifient la forme des lettres, pas le confort de lecture ; ce dernier s'évalue dans Lectio.

## Mobile

- **Problème de performance ouvert :** animer chaque lettre d'une phrase donnait 7 images par seconde sur un vrai téléphone. Calcul optimisé depuis : 14, l'affichage étant devenu le frein principal. Voir [les essais mobiles](MOBILE_TESTS.md#problème-ouvert--animer-chaque-lettre-dune-phrase).
- `CanvasTextRenderer` ne fonctionne que dans un navigateur. La démonstration dessine avec `react-native-svg` ; un module de dessin mobile serait une fonctionnalité nouvelle, à décider après les mesures.

## Limites connues de Shape et Typography

- Animer une page entière est coûteux : à réserver à un mot ou à quelques lignes.
- Polices : jeu latin de base, graisse normale. Il manque par exemple « Ÿ » et une partie de l'Europe centrale.
- Une ligature se dessine d'un bloc : pour colorer ou déplacer une seule de ses lettres, demander `ligatures: false`. Inter, dans la version utilisée, n'en contient pas.
- Pas d'écriture de droite à gauche ni de césure automatique ; les traits d'union conditionnels sont respectés.
- Un accent combinant sans lettre composée équivalente est posé sans ancrage précis.
- Le style calligraphique penche et ondule les lettres ; il ne crée pas de pleins et de déliés.
- Les fichiers `.sin` complets (couleurs, dégradés, découpes, plume) ne sont pas encore lus.

## Limites connues des formes déformées et de Motion

- Une forme déformée est une suite de points, à recalculer à chaque image. Elle ne s'enregistre pas en `.snh` ; la forme et sa déformation, si.
- `strain` donne un plafond prudent : une forme peut rester sans repli au-delà de 1.
- Quand plusieurs mouvements se combinent, leurs déformations agissent toutes avant les transformations.
- Animer un texte lettre par lettre avec Motion demande encore d'assembler soi-même les deux modules : c'est le rôle prévu de Composition.

## Limites connues du Core

- `analyze` a un coût proportionnel à échantillons × harmoniques ; une FFT sera utile pour l'audio.
- `encodeCompact` en mode libre essaie beaucoup de réglages : environ 4 ms pour 32 ondes. À réserver à la préparation, pas à l'affichage.
- Le mode harmonique n'est reconnu que si les fréquences sont des multiples exacts de 1 ou de la plus basse. Un arrondi suffit à basculer en mode libre, plus lourd mais correct.
- Le registre de modules et les Web Workers de `noyau.js` ne sont pas portés : aucun paquet n'en a encore besoin.
