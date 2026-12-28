# SINUS

Moteur génératif universel fondé sur une seule fonction : `S(t, f, a, p) = a · sin(2πft + p)`.

État : le Core, Shape, Typography et Motion sont écrits et testés. Audio et Composition n'existent pas encore.

C'est un moteur indépendant : le lecteur de documents Lectio est développé dans un dépôt séparé.

```sh
npm install
npm test        # tests, dont la comparaison avec le code d'origine
npm run check   # types
npm run build   # produit les dossiers dist/
npm run bench         # performances du Core
npm run bench:formats # pertes et tailles des formats
npm run bench:fonts   # fidélité et taille des polices
npm run fonts         # reconvertit les polices dans fonts/
npm run bench:motion  # coût d'une image animée
npm run motion        # produit la démonstration apps/motion/dist/index.html
npm run package       # assemble le paquet installable dans release/
npm run test:package  # l'essaie dans un projet neuf
npm run demo:install  # prépare la démonstration mobile, voir apps/mobile
npm run demo:web      # la démonstration en une page, apps/mobile/dist/index.html
npm run test:mobile   # essaie le paquet avec Expo et Hermes, voir docs/MOBILE_TESTS.md
npm run images        # réécrit les images de référence des tests, à regarder avant de les enregistrer
npm run specimen      # produit la page de test apps/specimen/dist/index.html
```

Node 22.18 ou plus récent est requis pour développer : il exécute le TypeScript directement.

- [Architecture](docs/SINUS_ARCHITECTURE.md)
- [API](docs/SINUS_API.md)
- [Données des glyphes](docs/SINUS_GLYPH_SPEC.md)
- [Mesures](docs/SINUS_BENCHMARK.md)
- [Limites et travaux restants](docs/SINUS_ROADMAP.md)
- [État des jalons](docs/ROADMAP_STATUS.md), [décisions](docs/DECISIONS.md), [questions ouvertes](docs/OPEN_QUESTIONS.md), [rapports](docs/reports/), [plan de livraison](docs/RELEASE_PLAN.md), [versions](CHANGELOG.md)
- [Démonstration mobile](apps/mobile/README.md) et [essais mobiles](docs/MOBILE_TESTS.md)
- [Audit M0](docs/SINUS_AUDIT.md) et [état actuel](docs/SINUS_CURRENT_STATE.md)

Ce dépôt est public : n'y enregistrer ni secret, ni donnée personnelle, ni configuration sensible.

## Licence

Logiciel propriétaire, tous droits réservés : voir [LICENSE](LICENSE).

Les polices de `fonts/` sont des versions converties de Literata et d'Inter, sous licence SIL Open Font License 1.1 (texte joint à chacune).
Leur conversion utilise opentype.js, un outil de développement : rien de tel n'est chargé par le moteur.
