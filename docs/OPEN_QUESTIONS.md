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

## Q6 — Créer la version 0.1.0 ?

- **Jalon :** livraison 0.1.0
- **Question :** autorisez-vous la création de la version 0.1.0 ?
- **Pourquoi :** le dépôt est public : le paquet sera téléchargeable par tous, et une version ne se reprend pas.
- **Choix :** (a) la créer maintenant ; (b) attendre le nom légal (Q7) ou la décision sur la visibilité.
- **Recommandation :** (a) si Lectio a besoin du moteur ; le code source est déjà visible.
- **Conséquences :** (a) Lectio peut l'installer ; (b) Lectio attend.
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
- **Q3 — Licence et visibilité ?** Licence propriétaire (D21) ; dépôts publics pour le moment (D23).
- **Q5 — Livraison à Lectio ?** Paquet versionné dans une GitHub Release. Voir D20 et D23.
