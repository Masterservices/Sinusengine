# Code d'origine

Copies exactes, à l'octet près, de six modules de la bibliothèque Modulo. Elles servent de référence : **ne pas les modifier**.
Les tests du Core exécutent `noyau.js` et des fonctions de `onde.js` pour vérifier que les résultats concordent.

| Fichier | Rôle | Devenir prévu |
|---|---|---|
| `noyau.js` | Formule, registre de modules, Web Workers | Formule portée dans `packages/core` |
| `trait.js` | Image ou SVG vers courbes, encodeur `.sin`, exports | Partie courbes vers Shape et Typography |
| `onde.js` | Décodeur et affichage `.sin` | Shape |
| `papier.js` | Lecture des courbes d'un PDF | Affichage fidèle dans le lecteur |
| `son.js` | Sons courts | Audio |
| `film.js` | Vidéo | Motion |

Ici, la fréquence est en **radians** : `a · sin(f·t + p)`. Le Core compte en **cycles** ; `fromRadianSeries` et `decodeLegacyWaves` font la conversion.
