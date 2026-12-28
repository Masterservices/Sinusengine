# Questions ouvertes

Aucune ne bloque le moteur.

## Q1 — Retrouver ou reconstruire `ecris()` ?

- **Jalon :** M3
- **Question :** avez-vous une piste pour l'original, ou autorisez-vous une reconstruction ?
- **Pourquoi :** la recherche complète n'a rien donné. Voir [ECRIS_SEARCH.md](ECRIS_SEARCH.md).
- **Choix :** (a) poursuivre avec l'une des pistes ; (b) clore le sujet sans reconstruire ; (c) reconstruire, à partir d'une description fournie par l'utilisateur.
- **Recommandation :** (b), sauf s'il a une valeur historique ou visuelle : la déformation locale demandée existe déjà.
- **Conséquences :** (a) aucun coût pour le moteur ; (b) la recherche reste documentée ; (c) le résultat sera une interprétation, à nommer comme telle.
- **Blocage :** la reconstruction seulement. Aucune ne sera faite sans accord.

## Q6 — Valider le plan de livraison

- **Jalon :** livraison 0.1.0
- **Question :** le plan de [RELEASE_PLAN.md](RELEASE_PLAN.md) convient-il, et avec quel accès pour Lectio ?
- **Pourquoi :** il crée un tag, une version GitHub et un accès entre deux dépôts.
- **Choix d'accès :** (a) jeton personnel limité en lecture à Sinusengine ; (b) application GitHub à jetons d'une heure.
- **Recommandation :** (a) pour commencer, (b) avant d'ouvrir le projet à d'autres personnes.
- **Conséquences :** (a) simple, mais à renouveler ; (b) plus sûr, plus long à installer.
- **Blocage :** la livraison à Lectio.

## Q7 — Qui est le titulaire des droits ?

- **Jalon :** livraison 0.1.0
- **Question :** quel nom légal, personne ou société, doit figurer dans `LICENSE` ?
- **Pourquoi :** « Masterservices » est le nom du compte GitHub. Il doit désigner une personne ou une société réelle pour être utile.
- **Choix :** (a) garder « Masterservices » ; (b) fournir le nom légal.
- **Recommandation :** (b), et faire relire la licence par un juriste avant la première vente.
- **Conséquences :** une ligne à modifier.
- **Blocage :** non.

# Questions résolues

- **Q2 — Où construire le lecteur PDF ?** Dans le dépôt séparé `Lectio`. Voir D14, qui annule D9.
- **Q4 — Tests automatiques sur GitHub ?** Oui. Voir D13.
- **Q3 — Licence et visibilité ?** Propriétaire, dépôt privé. Voir D21.
- **Q5 — Livraison à Lectio ?** Paquet versionné dans une version GitHub privée. Voir D20.
