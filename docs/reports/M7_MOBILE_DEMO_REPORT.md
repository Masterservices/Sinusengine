# Rapport — M7, démonstration et essais mobiles

## 1. État

En cours. La démonstration et les essais automatiques sont prêts. Les mesures sur de vrais téléphones restent à faire.

Aucune version n'est publiée. Lectio et la visibilité des dépôts n'ont pas été touchés.

## 2. Travail réalisé

- **Démonstration indépendante** de six pages : formes, ondes, lettres, mouvement, polices, vitesse. Elle utilise le paquet réel.
- **Essais automatiques** avec Expo 54 et 58 : assemblage Android et iOS, types, 20 contrôles dans Hermes.
- **Simulateurs :** la démonstration est compilée et lancée sur un Android et un iPhone simulés.
- **APK Android autonome**, produit par GitHub Actions et fourni en artefact après essai. Sans ordinateur, sans Expo Go, sans Internet.
- **Publication bloquée** tant que `LICENSE` ne nomme pas le titulaire des droits.
- `ecris()` : le besoin reste partiellement non satisfait. La démonstration affiche cette limite.

## 3. Fichiers

- **Créés :** `apps/mobile/`, `tools/mobile.ts`, `tools/mobile.test.ts`, `tools/build-hermes.sh`, `tools/check-apk.ts`, `tools/show-captures.sh`, `.github/workflows/mobile.yml`, `apk.yml` et `iphone.yml` (qui remplacent `simulators.yml`), `docs/MOBILE_TESTS.md`, ce rapport.
- **Modifiés :** `.github/workflows/release.yml` (blocage), `package.json` (commandes), `.gitignore`, README, état des jalons, limites, plan, décisions, questions.
- **Supprimés :** aucun. Le code du moteur (`packages/`) n'a pas changé.

## 4. Décisions

D29 à D34 dans [DECISIONS.md](../DECISIONS.md).

## 5. Tests réellement exécutés

| Niveau | Contrôle | Résultat |
|---|---|---|
| Ordinateur | Moteur | 108 sur 108 |
| Ordinateur | Paquet | 6 sur 6 |
| Hermes, sous Linux | Expo 54 (React Native 0.81.5) | 7 sur 7 |
| Hermes, sous Linux | Expo 58 (React Native 0.88.2) | 7 sur 7 |
| Navigateur | Les six pages et leurs réglages | Aucune erreur |
| Android 10 et 15 simulés | L'APK fourni : installation, ouverture par l'icône, six pages ouvertes au toucher, mesure, résultats conservés après un changement de page | Réussi, 20 contrôles sur 20 |
| Android 10 et 15 simulés | Captures des six pages, regardées | Affichage correct |
| iPhone 16e simulé, iOS 26.2 | Six pages affichées, captures regardées | 20 contrôles sur 20 |
| Blocage de la publication | Licence actuelle, nom vide, nom d'exemple | Bloquée, bloquée, autorisée |

Le blocage a été essayé en lançant sa vérification seule. L'action de publication, elle, n'a pas été lancée.

### Mesures sur simulateurs

Images par seconde, et temps de calcul médian par image, au commit `1d20a68` :

| | Android 10 simulé | Android 15 simulé | iPhone simulé |
|---|---|---|---|
| Scène du bateau | 23 (4 ms) | 22 (9 ms) | 60 (1 ms) |
| Mot de 6 lettres qui ondule | 22 (11 ms) | 21 (21 ms) | 60 (2 ms) |
| Phrase de 60 caractères qui ondule | **14 (53 ms)** | **9 (87 ms)** | 54 (16 ms) |
| Mise en page de 2 000 caractères | 35 ms | 50 ms | 13 ms |

La première mesure de la phrase, sur Android 15 simulé, donnait 21 images par seconde. La même machine en donne 9 ici : ces valeurs varient beaucoup d'un essai à l'autre.

**Un simulateur n'est pas un téléphone.** L'Android simulé dessine sans carte graphique, sur un ordinateur partagé. Ces chiffres ne prouvent ni que la démonstration sera lente sur un vrai téléphone, ni qu'elle sera fluide.

### Problème de performance ouvert

**L'animation de chaque lettre d'une phrase n'est pas validée.** Deux causes possibles apparaissent, à confirmer sur téléphone :

- **Le calcul.** Pour 60 images par seconde, il reste environ 16 ms par image. La phrase les dépasse sur les deux Android simulés, et les atteint sur l'iPhone simulé.
- **L'affichage.** Sur Android simulé, même le bateau, dont le calcul est court, reste vers 22 images par seconde.

Rien n'est optimisé ni masqué : l'application affiche « saccadé » sous 40 images par seconde, et signale ce point à l'étude.

### Tests qui demandent un appareil physique

Aucun n'a été fait. La liste est dans [les essais mobiles](../MOBILE_TESTS.md#ce-qui-demande-un-appareil-physique).

## 6. Problèmes et limites

- Le premier essai Android a échoué deux fois avant de démarrer : outils de GitHub trop anciens, puis chemin manquant. Aucun défaut du moteur.
- GitHub manque parfois de Mac : un essai iPhone peut être annulé sans avoir commencé. C'est arrivé plusieurs fois le 28 décembre 2026. Il suffit de le relancer.
- Les simulateurs ne couvrent qu'Expo 58, une version d'Android et une d'iOS.
- Sur iPhone, l'essai demande encore un ordinateur, ou un compte développeur Apple.
- L'APK porte la clé d'essai publique d'Expo : il ne convient pas à une diffusion.
- L'APK contient les versions pour téléphones de 64 et 32 bits, mais seule celle du simulateur (`x86_64`) a été exécutée.
- Il pèse 54 Mo, surtout à cause de React Native ; le moteur en représente moins de 0,1.

## 7. Questions

Q7 (titulaire des droits), Q8 (résultats sur téléphone) et Q1 (`ecris()`) dans [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md).

## 8. Prochain travail recommandé

1. Mesurer sur l'Android de l'utilisateur, avec l'APK ; puis sur un iPhone.
2. Si l'animation de texte saccade, l'optimiser dans le moteur, après accord.
3. Préciser le besoin `ecris()` à partir de la page Lettres.
4. Ensuite seulement, décider de l'intégration dans Lectio.

## 9. GitHub

Branche `claude/sinus-generative-engine-fasfkd`. Aucun tag, aucune version, aucune pull request. Dépôt public.
