# Sinus Démo

Petite application pour voir et mesurer ce que fait Sinusengine sur Android et iOS. Elle ne fait pas partie de Lectio et n'est publiée sur aucun magasin.

| Page | Ce qu'on y voit |
|---|---|
| Formes | Des formes exactes, puis une forme construite onde par onde |
| Ondes | Une onde qui traverse une grille ou une forme |
| Lettres | Déformation globale et locale des lettres, comparées à l'original |
| Mouvement | Une scène animée, et des mouvements à combiner |
| Polices | Votre texte en Literata ou Inter, cinq styles, avec ou sans ligatures |
| Vitesse | Trois scènes à comparer à l'œil selon la méthode, 20 contrôles de calcul, et des mesures de fluidité |
| Limites | Le composant natif sur dix minutes, avec des textes longs, et après une réouverture |
| Audit | Le composant de référence contre trois optimisations à l'essai |

## Sur Android, sans ordinateur

Android 7 ou plus récent.

1. Sur le téléphone, se connecter à [GitHub](https://github.com/login) dans le navigateur.
2. Ouvrir [la liste des APK](https://github.com/Masterservices/Sinusengine/actions/workflows/apk.yml), puis la ligne la plus haute marquée d'une coche verte. Tout en bas, sous **Artifacts**, toucher `sinus-demo-….apk`.
3. Ouvrir le fichier téléchargé. Android demande d'autoriser ce navigateur à installer des applications : accepter.
4. Si Play Protect avertit que l'application est inconnue, choisir **Plus de détails**, puis **Installer quand même**. C'est normal : l'application ne vient pas du Play Store.
5. Ouvrir **Sinus Démo**.

On peut ensuite retirer l'autorisation : *Paramètres › Applications › Accès spécial › Installer des applis inconnues*. Les noms varient selon la marque.

L'application ne demande aucune autorisation, pas même Internet. Elle n'envoie rien.

### Faire la mesure

1. Désactiver l'économie d'énergie, fermer les autres applications, débrancher le chargeur.
2. Ouvrir **Vitesse**, descendre, toucher **3. Comparer le composant natif**, et ne plus toucher l'écran pendant 2 minutes environ. L'écran reste allumé.
3. Toucher **Partager les résultats** et les envoyer. Une nouvelle mesure efface la précédente.
4. Laisser le téléphone refroidir 2 minutes, puis recommencer sans fermer l'application : l'ordre s'inverse. Partager aussi.
5. En haut de la page, choisir **Phrase**, mettre **Animation** sur oui, et passer de **Actuelle** à **Composant natif**. Dire si une différence se voit.
6. Les mesures **1** (chaque étape) et **2** (calcul en avance) se lancent de la même façon.
7. Ajouter ce que vous voyez : saccades dans **Lettres** ou **Mouvement**, réglages difficiles au doigt, téléphone qui chauffe.

Les résultats restent affichés tant que l'application est ouverte. La fermer les efface.

### Mesurer les limites du composant natif

Environ 25 minutes. Il faut l'APK `d1dc27d` ou plus récent.

1. Charger le téléphone au-dessus de 50 %, le débrancher, désactiver l'économie d'énergie, fermer les autres applications.
2. Ouvrir **Limites**, toucher **2. Dix minutes d'animation**, poser le téléphone et ne plus y toucher. Noter à la fin s'il est chaud.
3. Le laisser refroidir 5 minutes, puis toucher **1. Textes de plus en plus longs**. Vers la fin, la méthode JavaScript peut sembler bloquée : c'est ce qu'on mesure.
4. Toucher **Partager les limites** et envoyer le texte.
5. Fermer l'application depuis la liste des applications récentes, puis la rouvrir. Les résultats doivent être encore là.
6. Toucher **3. Vérifier après réouverture**, puis **Partager les limites** de nouveau.

Si l'application se ferme seule ou se bloque, la rouvrir et partager : elle dit où elle s'est arrêtée. Relancer un essai sans fermer l'application remplace son résultat précédent.

### Audit des textes longs

Les APK `52321a2` et `8382bc5` ne doivent plus servir : le premier contient un défaut dans la version 3, le second peut abîmer puis remplacer le journal de la page **Audit**.

**Sauvegarder les anciens résultats, avant d'installer la version 0.1.1 :**

1. Dans l'ancienne application, **sans lancer de mesure**, ouvrir **Audit** et toucher **Partager l'audit**, puis **Limites** et **Partager les limites**. Garder les deux textes hors du téléphone.
2. Installer le nouvel APK **par-dessus** l'ancien. Ne jamais désinstaller : cela efface tous les résultats.
3. Ouvrir l'application. Les anciens fichiers sont copiés avant l'ouverture de la première page. Dans **Audit**, la ligne « Ouverture 1 » doit indiquer « toutes conformes à leur empreinte ».
4. Toucher **Enregistrer une copie** : tous les résultats vont dans le dossier **Téléchargements** du téléphone.

Android refuse ensuite de réinstaller un ancien APK par-dessus : c'est voulu.

**Mesurer, seulement quand l'essai est décidé :**

1. Débrancher le téléphone chargé, désactiver l'économie d'énergie, fermer les autres applications.
2. Ouvrir **Audit** et lancer une mesure. Partager l'audit après chacune.
3. Pour **Dix minutes**, choisir d'abord **2 000 caractères** et la version. Laisser refroidir 5 minutes entre deux essais, sans quitter l'application.
4. Si l'application se ferme : la rouvrir, aller dans **Audit**, puis partager. Le motif y est écrit.

La version 3 n'est pas proposée sur un vrai téléphone. Les anciens journaux ont leur propre bouton de partage. Un fichier abîmé est signalé en haut de la page, jamais remplacé.

### Bon à savoir

- **Application d'essai**, pas une version de Sinusengine. Le fichier est supprimé par GitHub après 90 jours.
- **Signature :** l'APK porte la clé d'essai publique d'Expo, que tout le monde possède. N'installer que le fichier pris à l'adresse ci-dessus, et ne pas le diffuser. Une vraie version demandera une clé privée.
- **Mise à jour :** installer un APK plus récent par-dessus l'ancien.
- **Désinstallation :** comme toute application.

## Avec un ordinateur, sur Android ou iPhone

Il faut un ordinateur avec Node 22.18 ou plus récent, sur le même Wi-Fi que le téléphone.

1. Installer **Expo Go** sur le téléphone. Il doit accepter Expo 58 ; [expo.dev/go](https://expo.dev/go) propose cette version pour Android.
2. Sur l'ordinateur, dans le dossier du dépôt :
   ```sh
   npm ci
   npm run demo:install
   cd apps/mobile
   npx expo start --no-dev --minify
   ```
3. Lire le QR code affiché, avec Expo Go sur Android ou l'appareil photo sur iPhone.
4. Ouvrir **Vitesse**, appuyer sur **2. Comparer le calcul en avance**, puis sur **Partager les résultats**.

`--no-dev --minify` évite le mode développement, plus lent, qui fausserait les mesures.

## Dans un navigateur

`npm run demo:web` produit `apps/mobile/dist/index.html`. Le code est le même, mais le dessin passe par le navigateur : cela ne remplace pas un essai sur téléphone.

## Modifier l'application

- `npm run demo:install` est à relancer après chaque changement du moteur : la démonstration utilise le paquet assemblé.
- `src/methods.ts` garde l'ancienne méthode de calcul, pour la comparer aux optimisations.
- `src/player.ts` enchaîne les images, avec ou sans calcul en avance.
- `modules/sinus-drawing/` est le composant Android expérimental. Il n'est pas dans le package Sinusengine.
- `tools/probe.ts` ajoute un chronomètre à react-native-svg, dans l'APK d'essai seulement. Ailleurs, ces durées manquent.
- `modules/frame-times/` lit les durées de dessin d'Android. Absent dans Expo Go et sur iPhone : ces mesures n'y apparaissent pas.
- `src/checks.ts` contient les contrôles, `src/expected.json` leurs résultats de référence.
- `expo-54/` sert seulement aux tests : la même application avec les dépendances d'Expo 54.
