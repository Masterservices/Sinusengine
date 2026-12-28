# Questions ouvertes

Aucune ne bloque la suite.

## Q1 — Où se trouve `ecris()` ?

- **Jalon :** M3
- **Question :** dans quel fichier ou quelle conversation se trouve le prototype `ecris()` ?
- **Pourquoi :** la spécification demande de l'auditer, et il est introuvable dans le dépôt et les artefacts lus.
- **Choix :** (a) fournir le fichier ; (b) considérer que la grille `GLY` de `perseo.js` est ce prototype.
- **Recommandation :** (a) s'il existe encore, sinon (b).
- **Conséquences :** (a) il est audité, puis conservé dans `legacy/` ; (b) l'audit et l'évaluation de la grille sont faits, et la déformation locale existe déjà.
- **Blocage :** non.

## Q3 — Quelle licence, et dépôt public ou privé ?

- **Jalon :** M8, à trancher tôt de préférence
- **Question :** le code doit-il rester public, et sous quelle licence ?
- **Pourquoi :** le dépôt est public sans licence. Chacun peut lire le code, mais personne n'a officiellement le droit de le réutiliser.
- **Choix :** (a) privé ; (b) public sous licence libre ; (c) public, tous droits réservés.
- **Recommandation :** (a) si un produit commercial est envisagé, sinon (b).
- **Conséquences :** (a) réversible ; (b) les versions déjà diffusées restent libres ; (c) situation actuelle, à écrire clairement.
- **Blocage :** non.

## Q5 — Comment Lectio recevra-t-il le moteur ?

- **Jalon :** avant que Lectio n'utilise Sinus
- **Question :** sous quelle forme livrer Sinusengine à Lectio ?
- **Pourquoi :** les paquets sont privés et ne sont publiés nulle part. Un autre dépôt ne peut pas encore les installer simplement.
- **Choix :** (a) un seul paquet en fichier `.tgz`, joint à une version GitHub ; (b) publication sur npm ; (c) sous-module git.
- **Recommandation :** (a) : versions claires, sans compte npm.
- **Conséquences :** (a) un script d'assemblage à écrire ici ; (b) code public et nom à réserver ; (c) Lectio doit compiler le moteur.
- **Blocage :** Lectio seulement.

# Questions résolues

- **Q2 — Où construire le lecteur PDF ?** Dans le dépôt séparé `Lectio`. Voir D14, qui annule D9.
- **Q4 — Tests automatiques sur GitHub ?** Oui. Voir D13.
