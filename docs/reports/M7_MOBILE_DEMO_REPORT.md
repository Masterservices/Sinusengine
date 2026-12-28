# Rapport — M7, démonstration et essais mobiles

## 1. État

En cours. La démonstration et les essais automatiques sont prêts. Les mesures sur de vrais téléphones restent à faire.

Aucune version n'est publiée. Lectio et la visibilité des dépôts n'ont pas été touchés.

## 2. Travail réalisé

- **Démonstration indépendante** de six pages : formes, ondes, lettres, mouvement, polices, vitesse. Elle utilise le paquet réel.
- **Essais automatiques** avec Expo 54 et 58 : assemblage Android et iOS, types, 20 contrôles dans Hermes.
- **Simulateurs :** la démonstration est compilée et lancée sur un Android et un iPhone simulés.
- **Publication bloquée** tant que `LICENSE` ne nomme pas le titulaire des droits.
- `ecris()` : le besoin reste partiellement non satisfait. La démonstration affiche cette limite.

## 3. Fichiers

- **Créés :** `apps/mobile/`, `tools/mobile.ts`, `tools/mobile.test.ts`, `tools/build-hermes.sh`, `.github/workflows/mobile.yml` et `simulators.yml`, `docs/MOBILE_TESTS.md`, ce rapport.
- **Modifiés :** `.github/workflows/release.yml` (blocage), `package.json` (commandes), `.gitignore`, README, état des jalons, limites, plan, décisions, questions.
- **Supprimés :** aucun. Le code du moteur (`packages/`) n'a pas changé.

## 4. Décisions

D29 à D31 dans [DECISIONS.md](../DECISIONS.md).

## 5. Tests réellement exécutés

| Niveau | Contrôle | Résultat |
|---|---|---|
| Ordinateur | Moteur | 108 sur 108 |
| Ordinateur | Paquet | 6 sur 6 |
| Hermes, sous Linux | Expo 54 (React Native 0.81.5) | 7 sur 7 |
| Hermes, sous Linux | Expo 58 (React Native 0.88.2) | 7 sur 7 |
| Navigateur | Les six pages et leurs réglages | Aucune erreur |
| Android 15 simulé | Six pages affichées et regardées, contrôles de calcul | 20 sur 20 |
| iPhone 16e simulé, iOS 26.2 | Compilation, démarrage, polices lues, contrôles de calcul | 20 sur 20, au commit `7c3851d`. Captures faites, mais pas encore regardées |
| Blocage de la publication | Licence actuelle, nom vide, nom d'exemple | Bloquée, bloquée, autorisée |

Le blocage a été essayé en lançant sa vérification seule. L'action de publication, elle, n'a pas été lancée.

### Mesures sur simulateurs, à titre indicatif

| | Android simulé | iPhone simulé |
|---|---|---|
| Mise en page de 2 000 caractères | 81 ms | 14 ms |
| Scène du bateau | 29 images par seconde, calcul 1,9 ms | 60 images par seconde, calcul 0,9 ms |
| Phrase de 60 lettres qui ondule | 21 images par seconde, calcul 29 ms | 58 images par seconde, calcul 14 ms |

Un simulateur ne prédit pas la vitesse d'un téléphone : l'Android simulé dessine sans carte graphique. Un point est tout de même à surveiller : pour 60 images par seconde, il reste environ 16 ms par image, et **animer chaque lettre d'une phrase en consomme déjà l'essentiel**.

### Tests qui demandent un appareil physique

Aucun n'a été fait. La liste est dans [les essais mobiles](../MOBILE_TESTS.md#ce-qui-demande-un-appareil-physique).

## 6. Problèmes et limites

- Le premier essai Android a échoué deux fois avant de démarrer : outils de GitHub trop anciens, puis chemin manquant. Aucun défaut du moteur.
- GitHub manque parfois de Mac : un essai iPhone peut être annulé sans avoir commencé. C'est arrivé deux fois sur trois aujourd'hui. Il suffit de le relancer.
- Les simulateurs ne couvrent qu'Expo 58, une version d'Android et une d'iOS.
- Essayer sur un téléphone demande aujourd'hui un ordinateur.

## 7. Questions

Q7 (titulaire des droits), Q8 (résultats sur téléphone) et Q1 (`ecris()`) dans [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).

## 8. Prochain travail recommandé

1. Mesurer sur un Android et un iPhone.
2. Si l'animation de texte saccade, l'optimiser dans le moteur, après accord.
3. Préciser le besoin `ecris()` à partir de la page Lettres.
4. Ensuite seulement, décider de l'intégration dans Lectio.

## 9. GitHub

Branche `claude/sinus-generative-engine-fasfkd`. Aucun tag, aucune version, aucune pull request. Dépôt public.
