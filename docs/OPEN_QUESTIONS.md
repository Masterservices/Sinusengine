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

## Q8 — Que donne la démonstration sur de vrais téléphones ?

- **Jalon :** M7
- **Question :** quels sont les résultats de la page Vitesse sur votre Android et votre iPhone ?
- **Première réponse :** HUAWEI MAO-LX9N, Android 12, version `82bd262` : bateau 60 images par seconde, mot 21, phrase 7. Version optimisée `763c6da` : 57, 49 et 14. [Détails](reports/M7_ANIMATION_PERFORMANCE_REPORT.md).
- **Mesures suivantes, données par l'utilisateur :** phrase 8 avec la version d'origine, 17 optimisée, environ 25 en affichage seul. Avec le [composant natif](reports/M7_NATIVE_COMPONENT_REPORT.md), version `ded36d6` : 50 à 54. À mesurer : [ses limites](reports/M7_NATIVE_LIMITS_REPORT.md), version `d1dc27d`.
- **Pourquoi :** les simulateurs prouvent l'affichage, pas la fluidité.
- **Choix :** sur Android, installer l'APK en suivant [le guide](../apps/mobile/README.md). Sur iPhone, il faut encore un ordinateur.
- **Recommandation :** commencer par le téléphone le moins puissant.
- **Conséquences :** décider s'il faut optimiser avant Lectio.
- **Blocage :** la fin de M7 et la décision sur Lectio.

## Q7 — Qui est le titulaire des droits ?

- **Jalon :** livraison 0.1.0
- **Question :** quel nom légal, personne ou société, doit figurer dans `LICENSE` ?
- **Pourquoi :** la licence est provisoire et porte un champ réservé (D27).
- **Choix :** le nom d'une personne, ou celui d'une société existante.
- **Recommandation :** décider avec un juriste avant la première vente. Ce nom sera public.
- **Conséquences :** une ligne à modifier.
- **Blocage :** la version 0.1.0. L'action de publication refuse de continuer sans ce nom (D29).

# Questions résolues

- **Q2 — Où construire le lecteur PDF ?** Dans le dépôt séparé `Lectio`. Voir D14, qui annule D9.
- **Q4 — Tests automatiques sur GitHub ?** Oui. Voir D13.
- **Q3 — Licence et visibilité ?** Licence propriétaire (D21) ; dépôts publics pour le moment (D23).
- **Q5 — Livraison à Lectio ?** Paquet versionné dans une GitHub Release. Voir D20 et D23.
- **Q6 — Valider le plan de la version 0.1.0 ?** Oui, sous conditions : ni publication, ni intégration. Voir D29 et D30.
