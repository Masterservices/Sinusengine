# SINUS

Moteur génératif universel fondé sur une seule fonction : `S(t, f, a, p) = a · sin(2πft + p)`.

État : le Core, Shape et Typography sont écrits et testés. Audio, Motion et le lecteur PDF n'existent pas encore.

```sh
npm install
npm test        # tests, dont la comparaison avec le code d'origine
npm run check   # types
npm run build   # produit les dossiers dist/
npm run bench         # performances du Core
npm run bench:fonts   # fidélité et taille des polices
npm run fonts         # reconvertit les polices dans fonts/
npm run specimen      # produit la page de test apps/specimen/dist/index.html
```

Node 22.18 ou plus récent est requis pour développer : il exécute le TypeScript directement.

- [Architecture](SINUS_ARCHITECTURE.md)
- [API](SINUS_API.md)
- [Mesures](SINUS_BENCHMARK.md)
- [Feuille de route](SINUS_ROADMAP.md)

Les polices de `fonts/` sont des versions converties de Literata et d'Inter, sous licence SIL Open Font License 1.1 (texte joint à chacune).
Leur conversion utilise opentype.js, un outil de développement : rien de tel n'est chargé par le moteur.
