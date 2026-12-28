# Code d'origine

Copies exactes, à l'octet près, de six modules de la bibliothèque Modulo. Elles servent de référence : **ne pas les modifier**.
Les tests exécutent `noyau.js`, `trait.js` et `onde.js` pour vérifier que les résultats concordent.

| Fichier | Rôle | Devenir prévu |
|---|---|---|
| `noyau.js` | Formule, registre de modules, Web Workers | Formule portée dans `packages/core` |
| `trait.js` | Image ou SVG vers courbes, encodeur `.sin`, exports | Encodeur de courbes porté dans `packages/shape` |
| `onde.js` | Décodeur et affichage `.sin` | Décodeur de courbes porté dans `packages/shape` |
| `papier.js` | Lecture des courbes d'un PDF | Archive : Lectio est un dépôt séparé |
| `son.js` | Sons courts | Audio |
| `film.js` | Vidéo | Motion |

Ici, la fréquence est en **radians** : `a · sin(f·t + p)`. Le Core compte en **cycles** ; `fromRadianSeries` et `decodeLegacyWaves` font la conversion.
