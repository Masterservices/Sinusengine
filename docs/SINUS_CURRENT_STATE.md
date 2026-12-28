# État actuel

Au 28 décembre 2026. Détails et preuves dans [SINUS_AUDIT.md](SINUS_AUDIT.md).

## Ce qui fonctionne

- Calculer, échantillonner, composer, transformer et analyser des signaux.
- Enregistrer et relire un signal, exactement (Precision) ou avec une erreur annoncée (Compact).
- Convertir des contours en ondes, les transformer, les simplifier, les exporter en SVG.
- Composer un texte en lignes et paragraphes avec deux polices, cinq styles et une animation continue, dans un canvas ou en SVG.

## Ce qui n'existe pas encore

- Modules Audio, Motion et Composition ; outils de Studio.
- Lecteur PDF, extraction de texte, RSVP, tempo.
- Métadonnées dans les formats ; écriture du format de 3 octets.
- Ligatures, écritures non latines, écriture de droite à gauche.
- Lecture des fichiers `.sin` complets (couleurs, dégradés, découpes).

## Vérifier soi-même

```sh
npm ci
npm run check       # types
npm run build       # compilation
npm test            # 50 tests
npm run bench       # performances du Core
npm run bench:fonts # fidélité des polices
npm run specimen    # page de test
```

Résultat le jour de l'audit, sur une copie neuve : types et compilation sans erreur, 50 tests réussis sur 50.
