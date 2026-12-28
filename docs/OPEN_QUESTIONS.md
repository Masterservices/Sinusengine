# Questions ouvertes

Aucune ne bloque M2.

## Q1 — Où se trouve `ecris()` ?

- **Jalon :** M3
- **Question :** dans quel fichier ou quelle conversation se trouve le prototype `ecris()` ?
- **Pourquoi :** la spécification demande de l'auditer, et il est introuvable dans le dépôt et les artefacts lus.
- **Choix :** (a) fournir le fichier ; (b) considérer que la grille `GLY` de `perseo.js` est ce prototype.
- **Recommandation :** (a) s'il existe encore, sinon (b).
- **Conséquences :** (a) il est audité, puis conservé dans `legacy/` ; (b) l'audit de la grille est déjà fait, et la déformation locale existe déjà.
- **Blocage :** non.

## Q3 — Quelle licence, et dépôt public ou privé ?

- **Jalon :** M8, à trancher tôt de préférence
- **Question :** le code doit-il rester public, et sous quelle licence ?
- **Pourquoi :** le dépôt est public sans licence. Chacun peut lire le code, mais personne n'a officiellement le droit de le réutiliser.
- **Choix :** (a) privé ; (b) public sous licence libre ; (c) public, tous droits réservés.
- **Recommandation :** (a) si un produit commercial est envisagé, sinon (b).
- **Conséquences :** (a) réversible ; (b) les versions déjà diffusées restent libres ; (c) situation actuelle, à écrire clairement.
- **Blocage :** non.

## Q4 — Lancer les tests automatiquement sur GitHub ?

- **Jalon :** tous
- **Question :** ajouter un fichier GitHub Actions qui lance types, compilation et tests à chaque envoi ?
- **Pourquoi :** les tests ne tournent aujourd'hui qu'à la main.
- **Choix :** (a) oui ; (b) non.
- **Recommandation :** (a).
- **Conséquences :** (a) une erreur est signalée dès l'envoi ; si le dépôt devient privé, les minutes gratuites sont limitées ; (b) rien ne change.
- **Blocage :** non.

# Questions résolues

- **Q2 — Où construire le lecteur PDF ?** Dans `Sinusengine`. Voir D9.
