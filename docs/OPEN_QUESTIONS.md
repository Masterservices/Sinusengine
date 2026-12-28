# Questions ouvertes

Aucune ne bloque M1.

## Q1 — Où se trouve `ecris()` ?

- **Jalon :** M3
- **Question :** dans quel fichier ou quelle conversation se trouve le prototype `ecris()` ?
- **Pourquoi :** la spécification demande de l'auditer, et il est introuvable dans le dépôt et les artefacts lus.
- **Choix :** (a) fournir le fichier ; (b) considérer que la grille `GLY` de `perseo.js` est ce prototype.
- **Recommandation :** (a) s'il existe encore, sinon (b).
- **Conséquences :** (a) il est audité, puis conservé dans `legacy/` ; (b) l'audit de la grille est déjà fait, et la déformation locale existe déjà.
- **Blocage :** non.

## Q2 — Où construire le lecteur PDF ?

- **Jalon :** M5
- **Question :** le lecteur doit-il vivre dans ce dépôt ou dans `Lectio`, créé vide le même jour ?
- **Pourquoi :** cela fixe la façon dont le lecteur utilise le moteur et dont les deux évoluent.
- **Choix :** (a) ici, dans `apps/reader` ; (b) dans `Lectio`, avec le moteur comme dépendance.
- **Recommandation :** (a) tant que le moteur change souvent. Le séparer plus tard reste possible.
- **Conséquences :** (a) une seule série de tests et de versions ; (b) il faut publier le moteur à chaque changement.
- **Blocage :** M5 seulement.

## Q3 — Quelle licence, et dépôt public ou privé ?

- **Jalon :** M8, à trancher tôt de préférence
- **Question :** le code doit-il rester public, et sous quelle licence ?
- **Pourquoi :** le dépôt est public sans licence. Chacun peut lire le code, mais personne n'a officiellement le droit de le réutiliser.
- **Choix :** (a) privé ; (b) public sous licence libre ; (c) public, tous droits réservés.
- **Recommandation :** (a) si un produit commercial est envisagé, sinon (b).
- **Conséquences :** (a) réversible ; (b) les versions déjà diffusées restent libres ; (c) situation actuelle, à écrire clairement.
- **Blocage :** non.
