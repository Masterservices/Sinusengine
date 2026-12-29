# M7 : audit du rendu natif des textes longs

Branche isolée `claude/audit-textes-longs`, non fusionnée. **Le composant de référence, le moteur et les polices ne sont pas modifiés.** Les optimisations sont dans un module d'essai séparé, `apps/mobile/modules/sinus-lab/`.

Chaque résultat est marqué : **Huawei** (transmis par l'utilisateur), **simulateur**, **ordinateur** (vrai moteur de dessin d'Android, sans téléphone) ou **hypothèse**.

## 1. Diagnostic technique

Le composant est écrit en Kotlin : il n'y a pas de C++ de notre côté. Les passages vers du C++ sont les appels à Android.

### Pourquoi le coût suit la longueur

Une lettre garde environ 123 points, quelle que soit sa taille. À 2 000 caractères, chaque image traite donc **245 146 points**, contre 7 279 pour la phrase.

| Étape à 2 000 caractères | Huawei | Cause |
|---|---|---|
| Calcul | 12,6 ms | Chaque point de chaque lettre est déformé et arrondi, même quand la même lettre se répète. Il n'y a qu'environ 21 800 points distincts : le mouvement est refait 11 fois |
| Tracé | 35,4 ms | **Un appel natif `lineTo` par point.** 35,4 ms ÷ 245 146 = 144 ns par appel. Dans Android 12, cet appel n'a pas de voie rapide (vérifié dans son code) |
| Dessin | 40,9 ms | Le processeur peint le tracé avec anticrénelage, sur le fil d'affichage |
| Application React Native | 50,5 ms | **Contient déjà le calcul et le tracé** (48,0 ms). Le reste, environ 2,5 ms, est le vrai coût de React Native |
| Total Android | 161,1 ms | Contient aussi des attentes. Ces lignes ne s'additionnent pas |

Le travail réel d'une image est donc d'environ 89 ms, cohérent avec 10 images par seconde.

Sur ordinateur, pour le même texte :

- 245 146 `lineTo` prennent 9,1 ms, sur 9,6 ms de tracé au total ;
- peindre prend 27 à 28 ms avec anticrénelage et 7 ms sans ;
- effacer l'image (0,1 ms) et transformer le tracé (0,2 ms) ne comptent pas.

### Ce qui peut être réutilisé entre deux images

| Élément | Réutilisable ? |
|---|---|
| Mesures typographiques, mise en page, positions au repos | **Déjà fait** : calculées et envoyées une seule fois |
| Objets `Path`, `Paint`, `Matrix`, image | **Déjà fait**, sauf un `Canvas` léger par image |
| Déformation d'une même lettre | **Oui**, dans une même image : optimisation 1 |
| Tracé d'une image à l'autre | Non : toutes les lettres ondulent, tous les points changent |
| Tracé d'une lettre, seulement déplacé | **Non.** 4 fois plus rapide à construire, mais environ 100 000 pixels changent sur 545 136 (ordinateur) |
| Mise à jour des seuls éléments modifiés | Sans effet : tout est modifié |
| Échanges JavaScript / natif | **Déjà réduits** à 8 nombres par image |

## 2. Fonctions responsables

| Fonction | Fichier | Coût |
|---|---|---|
| `Drawing.points` et `hundredths` | `modules/sinus-drawing/…/Drawing.kt` | Calcul |
| `SinusDrawingView.update`, boucle `path.lineTo` | `SinusDrawingView.kt` | Tracé |
| `SinusDrawingView.onDraw`, `target.drawPath` | `SinusDrawingView.kt` | Dessin |

Les trois s'exécutent sur le fil d'affichage.

## 3. Trois optimisations prioritaires

| | Principe | Gain | Risque |
|---|---|---|---|
| **1. Lettres** | Déformer chaque lettre distincte une seule fois par image | Petit | Très faible |
| **2. Tracé partagé** | Construire des morceaux du tracé sur plusieurs cœurs, les réunir dans l'ordre, peindre en une fois | Moyen sur ordinateur ; à mesurer sur téléphone | Faible à moyen : plusieurs fils à gérer, plus d'énergie |
| **3. Hors écran** | Faire tout le travail hors du fil d'affichage, et montrer la dernière image prête | Fil d'affichage libéré | Moyen : retard d'une image, 4 images en mémoire au lieu d'une |

Elles s'ajoutent l'une à l'autre et se choisissent dans la page **Audit**.

**Étudiées puis écartées**, car elles changent des pixels :

- **Lignes peintes en parallèle :** 45 ms ramenées à 20 à 22 ms sur ordinateur, mais **2 pixels différents sur 1 673 280** à 500 et à 2 000 caractères sur Android 10 simulé. Aucun sur Android 15.
- **Cache de tracés de lettres :** voir plus haut.

## 4. Mesures avant et après

### Ordinateur, 2 000 caractères, durée d'une image complète

| Référence | 1 | 1 + 2, avec 2 fils |
|---|---|---|
| 44,3 ms | 41,0 ms | 36,6 ms |

Tracé seul : 12,3 ms sur un fil, 7,5 ms sur deux, 4,9 ms sur quatre.

### Simulateurs, 2 000 caractères

Version `52321a2`, moyenne de deux passages.

| | Référence | 1 | 1 + 2 | 1 + 2 + 3 |
|---|---|---|---|---|
| Images par seconde, Android 10 | 17,3 | 15,8 | 16,7 | 17,5 |
| Images par seconde, Android 15 | 17,6 | 16,2 | 16,8 | 18,2 |
| Image complète, Android 10 | 51,4 ms | 49,0 ms | 46,5 ms | 55,3 ms |
| Image complète, Android 15 | 53,7 ms | 50,0 ms | 48,6 ms | 54,4 ms |
| Fil d'affichage occupé, Android 10 | 26,5 ms, plus 26,1 ms de dessin | 50,2 ms | 47,6 ms | **0,2 ms** |

**Sur simulateur, aucune version n'augmente nettement les images par seconde.** L'image se calcule 5 à 10 % plus vite avec 1 et 2, sans effet visible sur la fluidité. À 250 et 500 caractères, la version 3 y est même un peu plus lente que la référence.

Le simulateur utilise les mêmes cœurs pour l'application et pour imiter la carte graphique : il ne peut pas montrer le gain du parallélisme. **Le Huawei doit trancher.**

## 5. Comparaison pixel à pixel

Version `52321a2`, Android 10 et 15 simulés : référence et trois versions contre la méthode JavaScript.

| Contrôle | Résultat |
|---|---|
| Bateau, mot, phrase, 250, 500, 1 000 et 2 000 caractères, à trois instants | **0 pixel différent** sur 1 673 280 par scène, pour les quatre versions |
| Coordonnées | 937 186 sur 937 186 identiques |
| Mêmes contrôles après fermeture forcée et réouverture | Identiques |
| Moteur, paquet, Expo 54 et 58, pages, panne provoquée | Réussis |
| iPhone simulé | Réussi pour `4241a91`. Annulé pour `52321a2`, faute de Mac chez GitHub ; seuls du Kotlin et un libellé ont changé entre les deux |

## 6. Test de dix minutes

### L'arrêt sur le Huawei : cause non établie

**Je n'ai aucun journal de votre téléphone.** Ni trace, ni exception, ni message partagé n'est dans le dépôt, et l'essai ne s'est jamais arrêté sur simulateur. Je ne peux donc pas dire pourquoi il s'est arrêté.

Ce que la page **Limites** a déjà enregistré permet de trier :

| Texte affiché | Signification |
|---|---|
| « arrêtée pendant… » | Bouton touché ou page quittée. L'application n'est pas tombée |
| « interrompue pendant… » et « Avant l'ouverture N : … » | L'application s'est fermée. Android en donne le motif |
| Aucune ligne « Minute 1 » | Arrêt avant ou pendant le premier nettoyage |

**Hypothèses, non démontrées :** fermeture par la gestion d'énergie d'EMUI ; application ou écran quitté ; blocage du nettoyage de mémoire du test lui-même. Ce dernier attendait la fin d'un travail d'Android sans limite de temps (`runFinalization`) : c'est un défaut possible de mon test, pas du composant. Une fuite mémoire n'est pas le premier suspect : aucune n'apparaît sur simulateur.

### Le nouveau test isolé

Il n'utilise plus cette attente. Un **témoin** écrit dans un fichier du téléphone : blocage de plus de 3 secondes avec l'endroit exact du code, exception, manque de mémoire, mise en arrière-plan, puis motif et trace de fermeture d'Android. Vérifié en fermant l'application de force : l'arrêt est signalé à la réouverture.

### Résultats, simulateurs seulement

16 essais de dix minutes, **tous complets**, sans blocage, exception ni alerte de mémoire. Images par seconde, première puis dernière minute :

| Caractères | Android 10, référence | Android 10, version 3 | Android 15, référence | Android 15, version 3 |
|---|---|---|---|---|
| 250 | 25,9 puis 32,4 | 29,9 puis 31,3 | 23,5 puis 28,2 | 25,6 puis 26,3 |
| 500 | 24,5 puis 31,8 | 28,3 puis 28,2 | 21,5 puis 23,9 | 23,1 puis 23,1 |
| 1 000 | 25,7 puis 27,9 | 27,0 puis 26,6 | 21,5 puis 27,6 | 28,1 puis 28,8 |
| 2 000 | 19,7 puis 20,4 | 20,2 puis 19,9 | 20,0 puis 21,5 | 22,7 puis 23,0 |

| Relevé | Référence | Version 3 |
|---|---|---|
| Mémoire Java gardée après nettoyage | +0,1 à +0,2 Mo | 0,0 à +0,2 Mo |
| Mémoire native gardée | +0,1 à +0,9 Mo | −1,1 à −0,3 Mo |
| Mémoire JavaScript gardée | +0,1 Mo | +0,1 Mo |
| Mémoire totale | −2,1 à +15,2 Mo | −5,7 à +23,6 Mo |
| Objets Java créés par image | 131 à 220, soit 4 à 6 Ko | 192 à 346, soit 5 à 10 Ko |

La mémoire totale varie sans que les mémoires gardées suivent. Température et état thermique sont relevés, mais fictifs sur simulateur.

**La stabilité de dix minutes sur le Huawei n'est pas validée.**

## 7. Risques et limites

- **Une limite mesurée :** à 2 000 caractères, le dessin seul prend 40,9 ms sur le Huawei. Il dépasse les 33 ms disponibles pour 30 images par seconde. Aucune des trois optimisations ne l'accélère : **avec ces points, ce dessin par le processeur et 0 pixel différent, 30 images par seconde ne sont pas atteignables à cette longueur.**
- La version 3 retarde l'image : 71 à 75 ms entre la demande et l'affichage à 2 000 caractères, contre 47 à 51 ms pour les versions 1 et 2 (Android 10 simulé). Les trajectoires ne changent pas.
- La version 3 garde 4 images au lieu d'une : environ 6,5 Mo de plus à la taille du simulateur.
- Le travail sur plusieurs cœurs peut chauffer davantage. Seul le téléphone le dira.
- Au-delà d'environ 490 caractères, le texte d'essai se répète : la version 1 en profite un peu plus qu'avec un vrai texte.
- Pendant la mise au point, les essais ont trouvé trois défauts, corrigés : une matrice erronée, les 2 pixels ci-dessus, et des fils qui se ralentissaient entre eux.

## 8. Décision recommandée

1. **Ne rien intégrer maintenant.** Le gain de fluidité n'est pas démontré.
2. **Mesurer sur le Huawei** avec la page Audit : [marche à suivre](../../apps/mobile/README.md#audit-des-textes-longs).
3. Si le gain y est net, commencer par **1 et 2**, qui ne retardent pas l'image. Ajouter **3** seulement si libérer le fil d'affichage compte plus que ce retard.
4. **Pour dépasser la limite du dessin, il faudra choisir**, car ces pistes assouplissent une règle :
   - peindre les lignes en parallèle : le plus gros gain vu, au prix de 2 pixels sur 1,6 million sur Android 10 ;
   - moins de points pour les petites lettres : 245 146 ramenés à 178 111 avec la même finesse à l'écran que la phrase, mais les coordonnées changent ;
   - n'animer que les lignes visibles ou une partie du texte.

**Aucune modification du code de référence sans autorisation.**

## GitHub

- **Commits :** `03297fa` (point de retour), `63048b8` (1), `b0a32ff` (2), `4241a91` (3 et page Audit), `52321a2` (2 corrigée ; commit de l'APK).
- **GitHub Actions :** [52411630566](https://github.com/Masterservices/Sinusengine/actions/runs/52411630566)
- **Artefact :** [`sinus-demo-52321a2.apk`](https://github.com/Masterservices/Sinusengine/actions/runs/52411630566/artifacts/18099793068), 54 350 863 octets, disponible jusqu'au 28 mars 2027.
- **SHA-256 :** `2a9180d4f71a8bb3738d6cb889beece497bd06f3851893c909375be374d1ef07`
