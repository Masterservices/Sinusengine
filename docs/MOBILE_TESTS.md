# Essais mobiles

Quatre niveaux, du plus rapide au plus proche de la réalité. Chacun prouve des choses différentes.

| Niveau | Ce qu'il prouve | Ce qu'il ne prouve pas |
|---|---|---|
| **1. Ordinateur** (Node) | Les calculs sont justes | Que le téléphone sait exécuter le code |
| **2. Expo et Hermes** sous Linux | Le paquet s'assemble pour Android et iOS ; le moteur JavaScript des applications calcule la même chose | L'affichage, la lecture des polices sur l'appareil, la vitesse |
| **3. Simulateurs** Android et iPhone | L'application se compile, démarre, lit ses polices et s'affiche | La vitesse réelle, la batterie, le toucher |
| **4. Vrai téléphone** | Fluidité, mémoire, batterie, confort | — |

## Ce qui est automatique

| Fichier | Quand | Contenu |
|---|---|---|
| `tests.yml` | À chaque envoi | Niveau 1 : 108 tests du moteur, 6 du paquet |
| `mobile.yml` | À chaque envoi | Niveau 2 : 7 essais avec Expo 54, 7 avec Expo 58 |
| `simulators.yml` | Quand la démonstration change, ou à la demande | Niveau 3, avec Expo 58 seulement |

Au niveau 2, Android et iOS ont chacun leur assemblage, mais les deux résultats sont exécutés par le même Hermes, compilé pour Linux.

## Les 20 contrôles communs

Le même fichier, `apps/mobile/src/checks.ts`, est exécuté aux niveaux 2, 3 et 4, et comparé aux résultats de Node. Écart admis : un milliardième, car deux appareils peuvent arrondir différemment le dernier chiffre d'un sinus.

- **Core :** calcul, opérations, analyse, formats Precision, Compact et d'origine, refus de données abîmées.
- **Shape :** contours, transformation, déformation, format, SVG.
- **Motion :** poses, horloges, onde qui avance.
- **Typography :** Literata, Inter, cinq styles, ligatures, refus d'une onde trop forte.

## Lancer les essais

```sh
npm run demo:install                      # prépare la démonstration
SDK=54 npm run test:mobile                # sans Hermes : ces deux essais sont annoncés comme ignorés
tools/build-hermes.sh 58 ~/hermes-58      # une fois, environ dix minutes
SDK=58 HERMES=~/hermes-58/hermes npm run test:mobile
```

## Ce qui demande un appareil physique

- [ ] Android : page Vitesse, en mode normal
- [ ] iPhone : page Vitesse, en mode normal
- [ ] Fluidité ressentie, réglages au doigt, rotation de l'écran
- [ ] Mémoire, chauffe et batterie après dix minutes d'animation
- [ ] Un téléphone d'entrée de gamme, le cas le plus exigeant

La marche à suivre est dans [le guide de la démonstration](../apps/mobile/README.md).
