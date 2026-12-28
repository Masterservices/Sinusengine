# Questions ouvertes

Aucune ne bloque le moteur.

## Q1 — Que devait faire `ecris()` exactement ?

- **Jalon :** M3, à reprendre plus tard
- **Question :** faut-il régler chaque partie d'une lettre séparément, partir d'un trait, faire suivre le tracé à l'onde ?
- **Pourquoi :** l'original est introuvable, et le besoin initial n'est pas considéré comme entièrement satisfait. Voir [la comparaison](ECRIS_SEARCH.md#déformation-globale-et-déformation-locale).
- **Choix :** (a) préciser le besoin, puis reconstruire ; (b) attendre une trace de l'original.
- **Recommandation :** (a), après la version 0.1.0.
- **Conséquences :** (a) une fonctionnalité nouvelle, qui n'est pas l'original ; (b) aucun travail.
- **Blocage :** la reconstruction seulement. La piste est conservée.

## Q6 — Valider le plan de la version 0.1.0 ?

- **Jalon :** livraison 0.1.0
- **Question :** autorisez-vous les étapes 2 à 4 du [plan](RELEASE_PLAN.md) (accord A) ?
- **Pourquoi :** la compatibilité est vérifiée par le calcul, pas sur un vrai téléphone.
- **Choix :** (a) accord A ; (b) modifier le plan.
- **Recommandation :** (a). La publication (B) et Lectio (C) resteront à autoriser séparément.
- **Conséquences :** (a) aucun changement du moteur, rien de publié.
- **Blocage :** la version 0.1.0.

## Q7 — Qui est le titulaire des droits ?

- **Jalon :** livraison 0.1.0
- **Question :** quel nom légal, personne ou société, doit figurer dans `LICENSE` ?
- **Pourquoi :** la licence est provisoire et porte un champ réservé (D27).
- **Choix :** le nom d'une personne, ou celui d'une société existante.
- **Recommandation :** décider avec un juriste avant la première vente. Ce nom sera public.
- **Conséquences :** une ligne à modifier.
- **Blocage :** la version 0.1.0, car la licence est dans le paquet.

# Questions résolues

- **Q2 — Où construire le lecteur PDF ?** Dans le dépôt séparé `Lectio`. Voir D14, qui annule D9.
- **Q4 — Tests automatiques sur GitHub ?** Oui. Voir D13.
- **Q3 — Licence et visibilité ?** Licence propriétaire (D21) ; dépôts publics pour le moment (D23).
- **Q5 — Livraison à Lectio ?** Paquet versionné dans une GitHub Release. Voir D20 et D23.
