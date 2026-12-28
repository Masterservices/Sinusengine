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
| `tests.yml` | À chaque envoi | Niveau 1 : 113 tests du moteur, 6 du paquet, 5 du calcul en avance |
| `mobile.yml` | À chaque envoi | Niveau 2 : 7 essais avec Expo 54, 7 avec Expo 58 |
| `apk.yml` | Quand le moteur ou la démonstration change, ou à la demande | Niveau 3 : l'APK fourni, essayé au toucher sur Android 10 et 15 simulés : pages, puis limites du composant natif |
| `iphone.yml` | Quand la démonstration change, ou à la demande | Niveau 3 : iPhone simulé |

Le niveau 3 n'utilise qu'Expo 58. **Un simulateur n'est pas un téléphone :** ses mesures de vitesse ne valident rien.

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

- [x] Android, version `82bd262` : page Vitesse, en mode normal (HUAWEI MAO-LX9N)
- [x] Android, version `763c6da` : page Vitesse, mesure complète
- [ ] Android, étapes d'une image et calcul en avance : [marche à suivre](../apps/mobile/README.md)
- [x] Android, version `ded36d6` : composant natif, phrase à 50 à 54 images par seconde (HUAWEI MAO-LX9N)
- [ ] Android, version `d1dc27d` : dix minutes, textes longs, réouverture
- [ ] iPhone : page Vitesse, en mode normal
- [ ] Fluidité ressentie, réglages au doigt, rotation de l'écran
- [ ] Mémoire, chauffe et batterie après dix minutes d'animation
- [ ] Un téléphone d'entrée de gamme, le cas le plus exigeant

## Problème ouvert : animer chaque lettre d'une phrase

Sur un vrai téléphone (HUAWEI MAO-LX9N, Android 12), le 28 décembre 2026 : bateau 60 images par seconde, mot 21, phrase **7**. Il faut environ 16 ms par image pour en afficher 60 ; le calcul de la phrase en prenait 75 à lui seul.

Le calcul a depuis été réduit, sans changer aucun tracé. Sur le même téléphone, le mot atteint 49 images par seconde, mais la phrase seulement 14, et 34 sans aucun calcul. **Le problème reste ouvert et l'animation n'est pas validée :** le frein principal est maintenant l'affichage. Mesures, méthode et limites : [rapport](reports/M7_ANIMATION_PERFORMANCE_REPORT.md). Suite, une expérience à la fois : [affichage Android](reports/M7_RENDERING_PHASES_REPORT.md), puis [composant natif](reports/M7_NATIVE_COMPONENT_REPORT.md), qui atteint 50 à 54 images par seconde sur ce téléphone, puis [ses limites](reports/M7_NATIVE_LIMITS_REPORT.md), à mesurer.

## Marche à suivre

Elle est dans [le guide de la démonstration](../apps/mobile/README.md).
