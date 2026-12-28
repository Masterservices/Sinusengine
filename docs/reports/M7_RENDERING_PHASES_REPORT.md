# M7 : affichage Android, une expérience à la fois

Trois phases séparées, demandées le 28 décembre 2026. Une phase ne commence qu'après les résultats de la précédente.

| Phase | Contenu | État |
|---|---|---|
| 1. Mesures | Séparer chaque étape d'une image, sans rien optimiser | Prête, à lancer sur le Huawei |
| 2. Niveau 1 | Calcul en avance, seul | Prête, à lancer sur le Huawei |
| 3. Niveau 2 | Composant Android qui reçoit les points une seule fois | **En attente** des résultats de la phase 2 |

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
- **En avance :** envoyer l'image déjà prête, puis calculer la suivante pendant qu'Android affiche.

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

Essais sur Android simulés en cours. Résultats à inscrire ici.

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

Commits `aefd209`, `7c02032`, `b32a0a5`, branche `claude/sinus-generative-engine-fasfkd`. APK à inscrire après les essais. Aucun tag, aucune version, aucune pull request.
