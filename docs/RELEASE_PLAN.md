# Plan de livraison 0.1.0

**État : proposé, en attente de validation.** Rien n'est encore construit dans le dépôt, et rien n'a été fait dans Lectio.

## Le paquet

- Un seul fichier : `masterservices-sinusengine-0.1.0.tgz`, sans dépendance.
- Quatre entrées : `@masterservices/sinusengine/core`, `/shape`, `/motion` et `/typography`, plus `/fonts/*`.
- Contenu : JavaScript compilé, types, polices et licences. Ni sources, ni `legacy/`, ni tests.
- `private: true` : npm refuse de le publier par erreur.

**Essai fait dans un dossier temporaire, le 28 décembre 2026 :**

| Vérification | Résultat |
|---|---|
| Taille | 84 Ko, polices comprises |
| Deux assemblages de suite | Fichiers identiques, même SHA-256 |
| Installation dans un projet vide, exécution des quatre entrées, types | Réussies |
| Application qui n'utilise que Motion, assemblée par esbuild | 1,1 Ko : le reste est écarté |
| Paquet modifié après coup | Refusé par `npm ci` (`EINTEGRITY`) |

## Versions stables

- Numéros `MAJEUR.MINEUR.CORRECTIF`. Avant 1.0, un changement incompatible augmente le MINEUR.
- Un tag `v0.1.0` par version, jamais déplacé ni réutilisé.
- `CHANGELOG.md` : changements, incompatibilités, versions des formats de fichiers.
- Option GitHub « release immutability » : tag et fichiers verrouillés après publication. Elle ne vaut que pour les versions suivantes, donc à activer **avant** la première. À confirmer sur un dépôt privé ; sinon, l'empreinte enregistrée dans Lectio protège déjà.

## Publication

Une action GitHub, lancée à la main avec un numéro de version :

1. vérifie que le numéro correspond au paquet et que le tag n'existe pas ;
2. lance types, compilation et tous les tests ;
3. assemble le paquet, l'installe dans un projet vide et l'essaie ;
4. crée un brouillon avec le `.tgz` et `SHA256SUMS` ;
5. le publie.

Elle n'utilise que le jeton temporaire fourni par GitHub, limité à ce dépôt.

## Utilisation par Lectio

npm ne sait pas télécharger directement un fichier joint à une version privée. Lectio procède donc en deux temps :

1. un script télécharge la version exacte avec `gh release download`, dans `vendor/`, et vérifie son SHA-256 ;
2. `npm ci` installe `file:vendor/masterservices-sinusengine-0.1.0.tgz` et vérifie l'empreinte du `package-lock.json`.

Lectio enregistre le numéro et l'empreinte dans Git, **pas le `.tgz`**, ajouté à `.gitignore`. Passer à une autre version se fait en changeant ces deux valeurs.

## Accès sécurisé

| Où | Méthode |
|---|---|
| Ordinateur de développement | `gh auth login`. Aucun jeton dans un fichier du projet |
| Build de Lectio, pour commencer | Jeton personnel « fine-grained » : dépôt Sinusengine seul, permission *Contents* en lecture, date d'expiration. Enregistré dans les secrets de Lectio |
| Build de Lectio, ensuite | Application GitHub installée sur Sinusengine : jetons d'une heure, créés à chaque build |

Règles :

- le secret n'est donné qu'à l'étape de téléchargement ;
- jamais dans une variable destinée au navigateur (préfixes `VITE_`, `NEXT_PUBLIC_`…) ;
- jamais dans un build lancé par le code d'une personne extérieure ;
- en cas de fuite : révoquer, puis recréer.

Le jeton automatique de Lectio ne suffit pas : il est limité à son propre dépôt.

## Limites à connaître

- **Le code livré reste visible.** Une application web envoie le moteur au navigateur de chaque utilisateur. Un dépôt privé protège les sources et l'historique ; la licence protège les droits ; rien n'empêche techniquement de lire le code livré.
- **Le dépôt a été public.** Le rendre privé ne reprend pas les copies déjà faites. Aucun fork n'existait le 28 décembre 2026.
- **Polices.** Literata et Inter peuvent accompagner un produit commercial, avec leur licence, mais pas être vendues seules.
- **Tests GitHub.** Sur un dépôt privé, le temps d'exécution gratuit est limité.

## Étapes

| N° | Étape | Où | Qui |
|---|---|---|---|
| 1 | Valider ce plan et le nom légal | | Utilisateur |
| 2 | Rendre le dépôt privé, activer « release immutability » | Paramètres GitHub | Utilisateur |
| 3 | Script d'assemblage, essai d'installation automatique, `CHANGELOG.md` | Sinusengine | Claude |
| 4 | Action de publication | Sinusengine | Claude |
| 5 | Créer la version 0.1.0, après accord | Sinusengine | Claude ou utilisateur |
| 6 | Vérifier : téléchargement avec un accès autorisé, refus sans accès | Sinusengine | Claude et utilisateur |
| 7 | Créer le jeton et l'enregistrer dans Lectio | Paramètres GitHub | Utilisateur |
| 8 | Intégration, **après une validation séparée** | Lectio | À décider |

**La version 0.1.0 est prête quand** le paquet s'installe dans un projet neuf depuis la version privée, avec la bonne empreinte, et qu'un accès non autorisé est refusé.

## Références

- [Immutable releases](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases)
- [Fichiers joints aux versions, API](https://docs.github.com/en/rest/releases/assets)
- [Portée de GITHUB_TOKEN](https://docs.github.com/en/actions/concepts/security/github_token)
- [Changer la visibilité d'un dépôt](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility)
