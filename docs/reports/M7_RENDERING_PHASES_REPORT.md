# M7 : affichage Android, une expérience à la fois

Trois phases séparées, demandées le 28 décembre 2026. Une phase ne commence qu'après les résultats de la précédente.

| Phase | Contenu | État |
|---|---|---|
| 1. Mesures | Séparer chaque étape d'une image, sans rien optimiser | Prête, à lancer sur le Huawei |
| 2. Niveau 1 | Calcul en avance, seul | Prête, à lancer sur le Huawei |
| 3. Niveau 2 | Composant Android qui reçoit les points une seule fois | Autorisée ensuite : [prototype et résultats](M7_NATIVE_COMPONENT_REPORT.md) |

## 1. Objectif

Savoir où part le temps d'une image, puis le gain exact de chaque niveau. 60 images par seconde n'est pas un résultat acquis : seul le Huawei tranchera.

## 2. Travail réalisé

### Phase 1 : le trajet d'une image

| Étape | Mesure affichée | Où elle est prise |
|---|---|---|
| Calcul des points | `points` | JavaScript |
| Création du texte | `écriture du texte` | JavaScript |
| Mise à jour de React, copie du texte de Hermes vers C++ | `React et texte vers C++` | JavaScript |
| Attente du rafraîchissement suivant | `après une attente de` | React Native |
| Transfert de C++ vers Java, et reste du travail de React Native | `texte vers Java et divers` | React Native, par soustraction |
| Lecture du texte par react-native-svg | `lecture du texte` | Chronomètre ajouté |
| Création des objets du tracé | `objets` | Chronomètre ajouté |
| Dessin | `dessin de react-native-svg` | Chronomètre ajouté |
| Synchronisation, ordres, échange, carte graphique | mêmes noms | Android |

S'y ajoutent, pour chaque scène :

- **Mémoire Hermes et mémoire Java, séparées :** quantité créée par image, nombre et durée des nettoyages, dont ceux qui bloquent Java.
- **Fréquence du processeur** des fils d'affichage et JavaScript, si le téléphone autorise la lecture.
- **État du téléphone** au début et à la fin : fréquence de l'écran, économie d'énergie, chaleur.

### Expliquer les deux variations restées sans réponse

Quatre situations sont comparées, deux fois chacune, la seconde en ordre inverse :

| Situation | Calcul | Affichage | Question |
|---|---|---|---|
| Triangle | Non | Presque rien | Quel est le coût fixe du trajet et de l'écran ? |
| Images prêtes | Non | Oui | Que coûte l'affichage seul ? |
| Images prêtes, avec un calcul inutile à côté | Oui | Oui, sans lien avec le calcul | Le calcul gêne-t-il l'affichage par sa seule présence ? |
| Animation | Oui | Oui | Que se passe-t-il en vrai ? |

- **La préparation double pendant l'animation :** si elle ralentit aussi avec le calcul inutile, les deux se disputent le processeur ou la mémoire. L'écart entre la durée et le temps réel de processeur montre les moments où le fil d'affichage attend au lieu de travailler.
- **L'envoi à l'écran varie de 5 à 20 ms :** il est maintenant découpé en quatre durées. Si le triangle paie le même prix, ce temps ne vient pas de nos tracés.

### Phase 2 : le calcul en avance

- **Aujourd'hui :** à chaque rafraîchissement, calculer l'image, puis l'envoyer. L'affichage attend le calcul.
- **En avance :** envoyer l'image déjà prête, puis calculer la suivante pendant qu'Android affiche. Si elle n'est pas prête à temps, elle est envoyée dès qu'elle l'est.

L'image reste la même fonction du temps. Seul change le moment où elle est calculée. Comme l'instant d'affichage est prévu d'avance, l'application affiche aussi l'écart entre l'instant prévu et l'instant réel.

La mesure alterne méthode actuelle, avance, avance, méthode actuelle, pour chaque scène.

### Phase 3 : ce qui existe déjà

Le composant avait été écrit et envoyé (`7de8035`) avant la demande de séparer les phases. Il a été **retiré de la démonstration** (`aefd209`) et reste dans l'historique de Git. Rien de la phase 3 n'est dans l'APK fourni ici.

## 3. Fichiers créés

- `apps/mobile/src/player.ts` : les deux façons d'enchaîner les images.
- `apps/mobile/src/Picture.tsx`, `Viewer.tsx` : dessin et comparaison à l'œil.
- `tools/probe.ts` : ajoute le chronomètre à react-native-svg avant la compilation.
- `tools/player.test.ts` : essais du calcul en avance.

## 4. Fichiers modifiés

- `apps/mobile/src/Speed.tsx`, `frameTimes.ts`, `modules/frame-times/` : relevés et mesures.
- `tools/check-apk.ts`, `.github/workflows/apk.yml`, `tests.yml` : essais automatiques.

**Aucun fichier du moteur, aucune police, aucun arrondi n'a changé** (`packages/`, `fonts/`). Lectio n'a pas été touché.

## 5. Tests et résultats

### Contrôles, version `0c90b82`

| Contrôle | Résultat |
|---|---|
| Moteur, paquet, calcul en avance | 113 sur 113, 6 sur 6, 5 sur 5 |
| Expo 54 et Expo 58, avec Hermes | 7 sur 7 chacun |
| Pixels, méthode d'origine contre calcul en avance | **0 différent sur 557 760**, pour 3 scènes, à 2 instants, sur Android 10 et 15 simulés |
| Tracés relevés pendant l'animation en avance, contre la méthode d'origine | 58 sur 58 identiques |
| Contrôles de calcul dans l'application | 20 sur 20 |
| iPhone simulé, version `79a9329` (même application, script d'essai différent) | Réussi |

### Vitesse sur Android simulés

**Ces chiffres ne valident rien.** Un simple triangle n'y atteint pas non plus 60 images par seconde. Images par seconde, deux mesures par case :

| Scène | Actuelle, Android 10 | En avance, Android 10 | Actuelle, Android 15 | En avance, Android 15 |
|---|---|---|---|---|
| Bateau | 25 puis 26 | 26 puis 28 | 24 puis 26 | 28 puis 28 |
| Mot | 26 puis 26 | 28 puis 29 | 26 puis 27 | 32 puis 31 |
| Phrase | 17 puis 19 | 20 puis 19 | 20 puis 22 | 22 puis 24 |

Durées médianes de la phrase animée sur Android 15 simulé, méthode actuelle : points 1,7 ms, écriture du texte 11,9 ms, passage vers C++ 1,5 ms, passage vers Java et divers 0,8 ms, **lecture du texte 9,3 ms**, objets 0,2 ms, dessin 7,5 ms. Le transfert lui-même y coûte peu ; écrire puis relire le texte, beaucoup.

Le calcul inutile fait autant baisser la phrase que l'animation réelle : 22 puis 21, contre 21 puis 22, et 24 sans calcul. Sur ce simulateur, la perte vient donc du temps de calcul, pas d'un lien entre calcul et affichage.

### Défaut corrigé en route

La première version du calcul en avance attendait un rafraîchissement de trop quand l'image n'était pas prête. Elle ralentissait même le bateau : 24 à 25 images par seconde au lieu de 29 à 30. Depuis `79a9329`, l'image est montrée dès qu'elle est prête, et un essai le vérifie.

### Non exécuté

**Aucune mesure sur le Huawei.** Les variations de préparation et d'envoi à l'écran observées sur ce téléphone ne sont donc pas encore expliquées : les instruments pour le faire sont prêts.

## 6. Problèmes et limites

### Limites des instruments

| Instrument | Limite |
|---|---|
| Chronomètre dans react-native-svg | L'APK d'essai contient une copie modifiée de cette bibliothèque. Aucune instruction d'origine n'est retirée, mais lire l'horloge coûte un peu, surtout quand une scène a beaucoup de tracés. Le coût est le même pour toutes les méthodes |
| `texte vers Java et divers` | Obtenu par soustraction : contient le transfert et le reste du travail de React Native. Les deux ne sont pas séparables sans modifier React Native |
| `React et texte vers C++` | Contient aussi le travail de React. Mesure le passage jusqu'à la prise en compte par React ; la fin de l'envoi se fait juste après et n'y figure pas |
| Durées d'Android | Médianes de chaque étape, prises séparément : leur somme n'égale pas la durée totale. `échange` peut n'être que de l'attente de l'écran. La carte graphique n'est donnée qu'à partir d'Android 12 |
| Mémoire | Totaux de toute l'application, relevés compris. La mémoire native (C++, images) n'est pas comptée |
| Nettoyages Java | La plupart se font à côté de l'affichage : leur durée ne s'ajoute pas à celle de l'image. Seuls les bloquants arrêtent Java |
| Fréquence du processeur | Dix relevés par seconde, pas un par image. Beaucoup de téléphones interdisent cette lecture : `illisible` s'affiche alors |
| Écart entre instant prévu et réel | Mesuré à l'envoi de l'image par JavaScript, pas à son arrivée sur l'écran |
| Calcul inutile | Il précède l'affichage, comme dans l'animation : les images par seconde comptent ce délai. C'est la durée de préparation qui montre si les deux travaux se gênent |
| Images par seconde | Comptées de deux façons, côté JavaScript et côté Android. En cas d'écart, celle d'Android dit ce qui a été affiché |

### Autres limites

- Le calcul en avance ne rend rien moins cher. Il ne peut aider que si calcul et affichage se font vraiment en même temps, sur deux cœurs. S'ils se disputent la mémoire, le gain peut être faible, voire nul.
- La phrase plafonnait à 34 images par seconde sans aucun calcul. **Le calcul en avance ne peut donc pas, à lui seul, dépasser nettement ce plafond.**
- L'effet inverse est possible : une animation irrégulière se voit davantage si l'instant prévu est faux. D'où l'écart affiché, et la comparaison à l'œil.

## 7. Questions

Q8 dans [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md) : résultats des deux mesures sur le Huawei.

## 8. Prochain travail recommandé

1. Lancer les deux mesures sur le Huawei, deux fois chacune : [marche à suivre](../../apps/mobile/README.md).
2. Écrire ici les résultats du niveau 1, avec son gain propre.
3. Ensuite seulement, remettre le composant de la phase 3 et le mesurer contre la méthode actuelle, sans calcul en avance.

## 9. GitHub

| Commit | Contenu |
|---|---|
| `7de8035`, `aefd209` | Composant de la phase 3, ajouté puis retiré |
| `7c02032` | Calcul en avance |
| `b32a0a5` | Mesures de chaque étape |
| `9005fe6`, `79a9329` | Instant prévu plus juste, puis rafraîchissement perdu corrigé |
| `f9ef3db`, `0c90b82` | Essais Android plus sûrs ; `0c90b82` est le commit de l'APK |

- **APK :** [sinus-demo-0c90b82.apk](https://github.com/Masterservices/Sinusengine/actions/runs/52346287387/artifacts/18072597393), 54 264 559 octets, disponible jusqu'au 28 mars 2027.
- **SHA-256 :** `02208592c32c37a2599e1331a4948479d81f387d4fceb32898b804133251fb24`
- **Signature :** clé d'essai publique d'Expo, la même que les APK précédents.

Branche `claude/sinus-generative-engine-fasfkd`. Aucun tag, aucune version, aucune pull request.
