# État actuel

Au 28 décembre 2026, après M4. Détails et preuves dans [SINUS_AUDIT.md](SINUS_AUDIT.md).

## Ce qui fonctionne

- Calculer, échantillonner, composer, transformer et analyser des signaux.
- Enregistrer et relire un signal, exactement (Precision) ou avec une erreur annoncée (Compact).
- Échanger des ondes de 3 octets avec le code d'origine.
- Joindre des métadonnées à un signal et les garder dans le format Precision.
- Convertir des contours en ondes, les transformer, les simplifier, les exporter en SVG.
- Déformer des formes par des ondes, les assembler en calques et les animer de façon reproductible.
- Composer un texte en lignes et paragraphes, avec ligatures, avec deux polices, cinq styles et une animation continue, dans un canvas ou en SVG.

## Ce qui n'existe pas encore

- Modules Audio et Composition ; outils de Studio.
- Écritures non latines, écriture de droite à gauche.
- Lecture des fichiers `.sin` complets (couleurs, dégradés, découpes).

## Vérifier soi-même

```sh
npm ci
npm run check       # types
npm run build       # compilation
npm test            # tous les tests, images comprises
npm run bench       # performances du Core
npm run bench:formats # pertes, tailles et stabilité
npm run bench:fonts # fidélité des polices
npm run specimen    # démonstration des lettres
npm run motion      # démonstration des formes et du mouvement
npm run bench:motion # coût d'une image animée
```

Le lecteur PDF, l'extraction de texte, RSVP et le tempo ne relèvent pas de ce dépôt : voir [la séparation avec Lectio](SINUS_ARCHITECTURE.md#séparation-avec-lectio).

Résultats de chaque jalon dans [les rapports](reports/).
