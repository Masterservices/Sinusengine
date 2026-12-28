# Plan de livraison 0.1.0

**État : tout est prêt, aucune version n'est créée.** Rien n'a été fait dans Lectio. Les deux dépôts restent publics pour le moment (décision D23).

```sh
npm run package       # assemble release/masterservices-sinusengine-0.1.0.tgz
npm run test:package  # l'installe dans un projet neuf et l'essaie
```

## Le paquet

- Un seul fichier : `masterservices-sinusengine-0.1.0.tgz`, sans dépendance.
- Quatre entrées : `@masterservices/sinusengine/core`, `/shape`, `/motion` et `/typography`, plus `/fonts/*`.
- Contenu : JavaScript compilé, types, polices et licences. Ni sources, ni `legacy/`, ni tests.
- `private: true` : npm refuse de le publier par erreur.

**Vérifié à chaque envoi par `npm run test:package`, sauf la dernière ligne :**

| Vérification | Résultat |
|---|---|
| Contenu | Seulement les fichiers prévus ; 83 Ko, polices comprises |
| Deux assemblages de suite | Fichiers identiques, même SHA-256 |
| Installation dans un projet vide, exécution des quatre entrées, types | Réussies |
| Paquet modifié après coup | Refusé par `npm ci` (`EINTEGRITY`) |
| Application qui n'utilise que Motion, assemblée par esbuild | 1,1 Ko : le reste est écarté. Essai ponctuel |

## Versions stables

- Numéros `MAJEUR.MINEUR.CORRECTIF`. Avant 1.0, un changement incompatible augmente le MINEUR.
- Un tag `v0.1.0` par version, jamais déplacé ni réutilisé.
- `CHANGELOG.md` : changements, incompatibilités, versions des formats de fichiers.
- Option GitHub « release immutability » : tag et fichiers verrouillés après publication. Elle ne vaut que pour les versions suivantes, donc à activer **avant** la première. Dans tous les cas, l'empreinte enregistrée dans Lectio protège déjà.

## Publication

Onglet *Actions*, « Publier une version », avec le numéro. Jamais automatique. L'action (`.github/workflows/release.yml`) :

1. vérifie que le numéro est celui de `package.json` et figure dans `CHANGELOG.md` ;
2. lance types, tests et essai du paquet, sans droit d'écriture ;
3. dans une étape séparée, vérifie l'empreinte et l'absence du tag, crée un brouillon avec le `.tgz` et `SHA256SUMS`, puis le publie.

**Pas encore exécutée** : elle ne peut l'être qu'en créant une vraie version.

## Utilisation par Lectio

Tant que Sinusengine est public, aucun jeton n'est nécessaire :

```sh
npm install https://github.com/Masterservices/Sinusengine/releases/download/v0.1.0/masterservices-sinusengine-0.1.0.tgz
```

`package.json` retient l'adresse de la version exacte, et `package-lock.json` son empreinte. Changer de version, c'est changer cette adresse.

## Si Sinusengine devient privé

L'adresse ci-dessus cessera de fonctionner sans accès, y compris pour les versions déjà publiées. Lectio devra alors :

1. télécharger la version exacte dans `vendor/` avec `gh release download`, puis vérifier son SHA-256 ;
2. l'installer par `file:vendor/…tgz`, en gardant le `.tgz` hors de Git.

| Où | Accès |
|---|---|
| Ordinateur de développement | `gh auth login`. Aucun jeton dans un fichier du projet |
| Build de Lectio | Jeton « fine-grained » : Sinusengine seul, *Contents* en lecture, avec expiration. Ou, plus sûr, une application GitHub à jetons d'une heure |

- Le secret reste dans les secrets GitHub et n'est donné qu'à l'étape de téléchargement.
- Jamais dans une variable destinée au navigateur (préfixes `VITE_`, `NEXT_PUBLIC_`…), ni dans un build lancé par le code d'une personne extérieure.

Le jeton automatique de Lectio ne suffirait pas : il est limité à son propre dépôt.

## Limites à connaître

- **Tout est visible.** Sources, historique et paquet sont publics. La licence interdit leur réutilisation, mais rien ne l'empêche techniquement. Les conditions de GitHub permettent aussi à chacun de consulter et de dupliquer (« fork ») un dépôt public sur GitHub.
- **Passer en privé plus tard ne reprend pas les copies déjà faites.** Même alors, une application web enverrait le moteur au navigateur.
- **Polices.** Literata et Inter peuvent accompagner un produit commercial, avec leur licence, mais pas être vendues seules.

## Étapes

| N° | Étape | État |
|---|---|---|
| 1 | Assemblage, essai d'installation, `CHANGELOG.md` | Fait |
| 2 | Action de publication | Écrite, pas encore exécutée |
| 3 | Activer « release immutability » dans les paramètres | Utilisateur, avant la première version |
| 4 | Créer la version 0.1.0 | Attend l'accord de l'utilisateur |
| 5 | Installer cette version par son adresse dans un projet neuf | Après l'étape 4 |
| 6 | Intégration dans Lectio | Attend une validation séparée |

## Références

- [Immutable releases](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases)
- [Fichiers joints aux versions, API](https://docs.github.com/en/rest/releases/assets)
- [Portée de GITHUB_TOKEN](https://docs.github.com/en/actions/concepts/security/github_token)
- [Changer la visibilité d'un dépôt](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility)
