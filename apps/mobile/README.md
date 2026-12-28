# Sinus Démo

Petite application pour voir et mesurer ce que fait Sinusengine sur Android et iOS. Elle ne fait pas partie de Lectio et n'est publiée sur aucun magasin.

| Page | Ce qu'on y voit |
|---|---|
| Formes | Des formes exactes, puis une forme construite onde par onde |
| Ondes | Une onde qui traverse une grille ou une forme |
| Lettres | Déformation globale et locale des lettres, comparées à l'original |
| Mouvement | Une scène animée, et des mouvements à combiner |
| Polices | Votre texte en Literata ou Inter, cinq styles, avec ou sans ligatures |
| Vitesse | 20 contrôles de calcul, puis la fluidité de deux animations |

## Sur un téléphone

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
4. Ouvrir **Vitesse**, appuyer sur **Mesurer**, puis sur **Partager les résultats**.

`--no-dev --minify` évite le mode développement, plus lent, qui fausserait les mesures.

## Dans un navigateur

`npm run demo:web` produit `apps/mobile/dist/index.html`. Le code est le même, mais le dessin passe par le navigateur : cela ne remplace pas un essai sur téléphone.

## Modifier l'application

- `npm run demo:install` est à relancer après chaque changement du moteur : la démonstration utilise le paquet assemblé.
- `src/checks.ts` contient les contrôles, `src/expected.json` leurs résultats de référence.
- `expo-54/` sert seulement aux tests : la même application avec les dépendances d'Expo 54.
