# Corrections du banc, version 0.1.1

Journal des résultats et arrêt des mesures. Expérimental : rien ici n'est dans le paquet Sinusengine ni dans la référence.

## Défauts reproduits

Sur l'APK `8382bc5`, avec Android 10, 12 et 15 simulés, trois séries :

| Défaut | Constat |
|---|---|
| Journal illisible | 6 essais sur 9, **avant toute fermeture** de l'application. Le mélange dépend du hasard |
| Journal remplacé à l'ouverture suivante | 6 fois sur 6 : environ 30 000 octets de résultats remplacés par 80 octets |
| « Arrêter » sans effet sur le parallélisme | 9 essais sur 9 : son résultat tardif termine l'essai suivant |
| « Dix minutes » interrompues | 9 essais sur 9 : terminées après 23 à 62 secondes |

Relevés : [`results/2026-12-30`](results/2026-12-30).

## Causes démontrées

**Journal.** Depuis Expo 58, `File.write()` est asynchrone et utilise plusieurs fils. La page l'appelait plusieurs fois de suite sans attendre : deux écritures se chevauchaient dans le même fichier. Le fichier abîmé contient un journal complet, suivi de la fin d'une autre écriture.

À l'ouverture suivante, la page repartait d'un journal vide et l'écrivait par-dessus. Une coupure du téléphone n'est pas nécessaire. Avec l'ancien APK, 22 coupures brutales n'ont pas abîmé son journal.

**Arrêt.** « Arrêter » retirait la mesure de l'écran, mais le calcul continuait. Il occupait le fil partagé par toutes les fonctions asynchrones, et bloquait donc l'essai suivant. Sa réponse tardive était ensuite prise pour celle de cet essai.

**Autres faiblesses trouvées en relisant.** Après un arrêt, la vérification des pixels et le changement de texte pouvaient encore agir, et le comptage des objets Java pouvait rester allumé.

## Corrections

| Fichier | Rôle |
|---|---|
| `Journal.kt` | Un fichier par ouverture, en ajout seul. Aucun fichier existant n'est récrit. Chaque ligne a sa somme de contrôle et est gravée aussitôt |
| `Backup.kt` | Avant toute page, copie des anciens résultats, lisibles ou non, vérifiée par empreinte. Copie complète possible dans Téléchargements |
| `Work.kt` | Les mesures hors écran ont leur propre fil. L'arrêt attend leur vraie fin |
| `src/run.ts` | Une seule mesure à la fois. Rien n'est accepté après un arrêt |
| `src/results.ts` | Lecture seule des journaux, récupération des lignes intactes d'un fichier abîmé |

Un fichier abîmé n'est jamais réparé sur place : il est signalé en haut de la page, et ses lignes intactes sont affichées.

## Essais

Sans téléphone : `./run.sh`, et `node --test tools/results.test.ts` depuis la racine. Sur simulateur : `tools/check-results.ts`, modes `arret` et `conservation`.

## Résultats

APK `sinus-demo-0.1.1-4fde4af.apk`, version 0.1.1 (2), commit `4fde4af`.
SHA-256 : `132d040946c4fe57bb277bb7c0d2a0d25eee239df606a46070ed8789e99ef22a`.

| Essai | Résultat |
|---|---|
| Banc sans téléphone | 25 sur 25, et 8 sur 8 pour l'arrêt et la lecture des journaux |
| Android 10 et 15 simulés | 24 séries sur 24 |
| Android 12 simulé | 3 séries sur 3 : arrêt, conservation, audit |
| Arrêts, par Android | 8 arrêts pendant les 6 mesures, 10 arrêts immédiats : aucun travail ni résultat tardif |
| Fermetures forcées, redémarrage, coupures brutales, par Android | 4, 1 et 3 : aucune ligne annoncée perdue |
| iPhone simulé | Réussi sur `e273f98`, dont l'application est identique |

## Limites

- Rien n'a été essayé sur le Huawei.
- La page Limites utilise toujours l'ancienne écriture. Son fichier est copié à chaque ouverture, mais un résultat récent peut encore y être abîmé.
- Dans un fichier abîmé, les lignes touchées restent perdues.
- Une coupure de courant dans l'instant qui suit une ligne peut la perdre : elle est gravée juste après son écriture.
