# SINUS

Moteur génératif universel fondé sur une seule fonction : `S(t, f, a, p) = a · sin(2πft + p)`.

État : le Core (`packages/core`) est écrit et testé. Les modules Shape, Typography, Audio, Motion et le lecteur PDF n'existent pas encore.

```sh
npm install
npm test        # tests, dont la comparaison avec le code d'origine
npm run check   # types
npm run build   # produit packages/core/dist
npm run bench   # performances
```

Node 22.18 ou plus récent est requis pour développer : il exécute le TypeScript directement.

- [Architecture](SINUS_ARCHITECTURE.md)
- [API](SINUS_API.md)
- [Mesures](SINUS_BENCHMARK.md)
- [Feuille de route](SINUS_ROADMAP.md)
