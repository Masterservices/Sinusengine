# Sinus Démo

Petite application pour voir et mesurer ce que fait Sinusengine sur Android et iOS. Elle ne fait pas partie de Lectio et n'est publiée sur aucun magasin.

| Page | Ce qu'on y voit |
|---|---|
| Formes | Des formes exactes, puis une forme construite onde par onde |
| Ondes | Une onde qui traverse une grille ou une forme |
| Lettres | Déformation globale et locale des lettres, comparées à l'original |
| Mouvement | Une scène animée, et des mouvements à combiner |
| Polices | Votre texte en Literata ou Inter, cinq styles, avec ou sans ligatures |
| Vitesse | 20 contrôles de calcul, puis la fluidité de trois animations |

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

1. Désactiver l'économie d'énergie, et fermer les autres applications.
2. Ouvrir **Vitesse**, toucher **Mesure complète**, et ne plus toucher l'écran pendant 2 minutes environ. L'écran reste allumé.
3. Toucher **Partager les résultats**, et les envoyer.
4. Recommencer une deuxième fois : l'ordre s'inverse, pour vérifier l'effet de la chaleur. Partager aussi ces résultats.
5. Ajouter ce que vous voyez : saccades dans **Lettres** ou **Mouvement**, réglages difficiles au doigt, téléphone qui chauffe.

Les résultats restent affichés tant que l'application est ouverte. La fermer les efface.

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
4. Ouvrir **Vitesse**, appuyer sur **Mesure complète**, puis sur **Partager les résultats**.

`--no-dev --minify` évite le mode développement, plus lent, qui fausserait les mesures.

## Dans un navigateur

`npm run demo:web` produit `apps/mobile/dist/index.html`. Le code est le même, mais le dessin passe par le navigateur : cela ne remplace pas un essai sur téléphone.

## Modifier l'application

- `npm run demo:install` est à relancer après chaque changement du moteur : la démonstration utilise le paquet assemblé.
- `src/methods.ts` garde l'ancienne méthode de calcul, pour la comparer aux optimisations.
- `modules/frame-times/` lit les durées de dessin d'Android. Absent dans Expo Go et sur iPhone : ces mesures n'y apparaissent pas.
- `src/checks.ts` contient les contrôles, `src/expected.json` leurs résultats de référence.
- `expo-54/` sert seulement aux tests : la même application avec les dépendances d'Expo 54.
