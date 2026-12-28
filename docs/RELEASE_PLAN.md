# Plan technique de la version 0.1.0

**État : à valider.** Rien n'est publié, rien n'est fait dans Lectio. Sinusengine et Lectio restent publics (D23).

L'assemblage, l'essai du paquet et l'action de publication manuelle sont déjà dans le dépôt depuis le commit `5d1baf3`. Aucun tag ni aucune version n'existe.

## 1. Le paquet

Un fichier, `masterservices-sinusengine-0.1.0.tgz`, de 83 Ko, joint à une GitHub Release. Il est écrit en JavaScript pur : aucun code Android ou iOS à compiler. `private: true` empêche de le publier sur npm par erreur. `@masterservices` reprend le nom du compte GitHub ; ce n'est pas une mention légale.

| Module | Rôle | Dépend de |
|---|---|---|
| `/core` | Signaux, analyse, formats | Rien |
| `/shape` | Contours en ondes, déformation, SVG | core |
| `/motion` | Position, rotation, échelle, horloges | core, shape |
| `/typography` | Police, mise en page, styles, dessin | core, shape |
| `/fonts/*` | Literata et Inter converties, et leurs licences | — |

Aucune dépendance extérieure. Sources, tests et `legacy/` ne sont pas livrés.

## 2. React Native et Expo

### Ce qui a été essayé

Le 28 décembre 2026, avec le paquet réel installé dans deux applications Expo neuves. Le calcul a été exécuté dans Hermes, le moteur JavaScript des applications, compilé pour Linux à la version exacte demandée par chaque application.

| Contrôle | Expo 54 (React Native 0.81.5) | Expo 58 (React Native 0.88.2) |
|---|---|---|
| Assemblage Android | Réussi | Réussi |
| Assemblage iOS | Réussi | Réussi |
| Types TypeScript | Réussis | Réussis |
| Core, Shape, Motion dans Hermes | Mêmes résultats que Node | Mêmes résultats que Node |
| Typography dans Hermes | Mêmes résultats, avec le `TextDecoder` fourni par Expo | Mêmes résultats |
| `CanvasTextRenderer` | **Ne fonctionne pas** | **Ne fonctionne pas** |

Systèmes minimaux : ceux de l'application, le moteur n'en ajoute aucun. Expo 58 demande Android 7 et iOS 16.4 ; React Native 0.81, utilisé par Expo 54, demande Android 7 et iOS 15.1.

### Trois points à connaître

1. **Dessin.** `CanvasTextRenderer` a besoin de `Path2D`, qui n'existe que dans un navigateur. Sur mobile, Lectio dessinera les contours avec `react-native-svg` (licence MIT). Une petite application qui le fait s'assemble pour Android et iOS ; son affichage n'a pas été vu.
2. **Polices.** Metro, l'outil d'assemblage d'Expo, ne connaît pas `.snf`. Il faut l'ajouter dans le `metro.config.js` de Lectio. Sans cela, l'assemblage échoue ; avec, il réussit.
   ```js
   const config = require("expo/metro-config").getDefaultConfig(__dirname);
   config.resolver.assetExts.push("snf");
   module.exports = config;
   ```
3. **`TextDecoder`.** Typography en a besoin pour lire une police. Il manque dans le Hermes de React Native 0.81 ; Expo 54 le fournit. Une application React Native 0.81 sans Expo devrait l'ajouter.

### Ce qui n'est pas prouvé

- **Aucun essai sur un vrai téléphone, ni sur émulateur.** Affichage, chargement de la police sur l'appareil, fluidité, mémoire et batterie restent à mesurer.
- Expo 55 à 57 n'ont pas été essayés.
- L'adaptation à la version d'Expo de Lectio : son dépôt n'a pas été consulté.

**Conclusion :** le calcul est compatible. L'affichage mobile est plausible, mais doit être validé sur un Android et un iPhone avant d'être annoncé.

## 3. Installation sans jeton

```sh
npm install https://github.com/Masterservices/Sinusengine/releases/download/v0.1.0/masterservices-sinusengine-0.1.0.tgz
```

Le fichier est public : ni jeton, ni identifiant, ni secret dans Lectio, son code ou ses réglages. Si Sinusengine devient privé un jour, l'accès sera à redéfinir avant le changement, car cette adresse cessera de fonctionner.

## 4. Empreinte

- **Dans Lectio :** npm inscrit l'empreinte SHA-512 dans `package-lock.json`, à enregistrer dans Git. Les builds utilisent `npm ci`, qui refuse un fichier différent. Essayé avec une adresse web locale : le paquet modifié est refusé (`EINTEGRITY`).
- **À la première installation :** aucune empreinte n'est encore connue. Il faut donc comparer le fichier téléchargé avec `SHA256SUMS`, publié à côté : `sha256sum --check SHA256SUMS`, ou `shasum -a 256 --check SHA256SUMS` sur Mac. Ce contrôle détecte un fichier abîmé, pas un compte GitHub piraté.
- **Chez GitHub :** l'option « release immutability » verrouille le tag et les fichiers. À activer avant la première version.
- Yarn et pnpm n'ont pas été essayés.

## 5. Licences

| Élément | Licence | Livré | Obligation |
|---|---|---|---|
| Moteur | Propriétaire provisoire, titulaire à confirmer | Oui | Nom à compléter |
| Literata, convertie | OFL 1.1 | Oui | Joindre le copyright et la licence ; ne pas vendre la police seule |
| Inter, convertie | OFL 1.1 | Oui | Les mêmes |
| opentype.js, esbuild, @types/node | MIT | Non, outils | Aucune pour le paquet |
| TypeScript | Apache 2.0 | Non, outil | Aucune pour le paquet |
| react-native-svg | MIT | Non, à ajouter dans Lectio | Mention dans Lectio |

- L'OFL autorise les versions converties et leur vente avec un logiciel. Aucun nom réservé n'est déclaré dans les deux licences fournies : les noms Literata et Inter peuvent rester.
- **Lectio devra afficher ces licences**, par exemple dans « Mentions légales » : le fichier texte du paquet n'est pas visible par l'utilisateur d'une application.
- Ceci est une vérification documentaire, pas un avis juridique.

## 6. Mises à jour

- Numéros `MAJEUR.MINEUR.CORRECTIF`. Avant 1.0, un changement incompatible augmente le MINEUR.
- Une version n'est jamais modifiée. Une erreur se corrige par une nouvelle version.
- `CHANGELOG.md` signale les incompatibilités et les versions des formats de fichiers.

Dans Lectio, une mise à jour est toujours volontaire : `npm update` ne change pas une adresse fixe.

1. Lire le `CHANGELOG.md`.
2. Sur une branche, installer la nouvelle adresse.
3. Vérifier l'empreinte, lancer les tests, essayer sur Android et iOS.
4. Enregistrer `package.json` et `package-lock.json` ensemble.

Revenir en arrière, c'est rétablir ces deux fichiers. Des données enregistrées dans un format plus récent peuvent alors devenir illisibles : le `CHANGELOG.md` devra l'indiquer.

## 7. Étapes, chacune après votre accord

| N° | Étape | Où | Accord |
|---|---|---|---|
| 1 | Nommer le titulaire des droits | `LICENSE` | Décision de l'utilisateur |
| 2 | Refuser la publication tant que ce nom est absent | Action de publication | A |
| 3 | Ajouter aux tests automatiques l'assemblage Expo et l'exécution dans Hermes | Tests | A |
| 4 | Essai sur un Android et un iPhone, dans une application d'essai séparée | Hors Lectio | A |
| 5 | Activer « release immutability » | Paramètres GitHub, par l'utilisateur | — |
| 6 | Créer la version 0.1.0, puis l'installer par son adresse et vérifier l'empreinte | GitHub | B |
| 7 | Intégration dans Lectio | Dépôt Lectio | C |

Les étapes 2 à 4 ne changent aucune fonctionnalité du moteur. Un module de dessin pour React Native serait une fonctionnalité nouvelle : il n'est pas prévu dans la 0.1.0.

## 8. Risques

- **Tout est public.** La licence interdit la réutilisation, mais ne l'empêche pas techniquement. GitHub permet de dupliquer un dépôt public sur son site. Une copie déjà faite ne se reprend pas.
- **L'action de publication n'a jamais tourné en entier.** Son premier essai complet sera la version 0.1.0.
- **Interface encore jeune.** Avant 1.0, elle peut changer.

## Sources

- [Versions prises en charge par Expo](https://docs.expo.dev/versions/latest/)
- [Texte de l'OFL](https://openfontlicense.org/open-font-license-official-text/) et [questions fréquentes](https://openfontlicense.org/ofl-faq/)
- [Versions immuables sur GitHub](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases)
- Version minimale d'iOS pour React Native 0.81 : `scripts/cocoapods/helpers.rb` du paquet installé
