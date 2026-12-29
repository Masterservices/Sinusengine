# M7, étape 0 : limites du prototype natif

Première étape, seule autorisée, du [plan d'intégration](../NATIVE_INTEGRATION_PLAN.md).

**Suite :** mesures du Huawei et recherche des coûts dans l'[audit des textes longs](M7_LONG_TEXT_AUDIT.md).

## 1. Objectif

Connaître les limites du prototype Android **tel qu'il est** : durée, longueur du texte, mémoire, fidélité, réouverture.

**État : essais prêts et réussis sur deux Android simulés. Aucune mesure de cette version sur le Huawei.** Les critères du plan (phrase à 30 images par seconde ou plus après dix minutes, sans mémoire qui grimpe) ne peuvent être jugés que là.

## 2. Travail réalisé

Une page **Limites** dans la démonstration, avec trois essais :

| Essai | Ce qu'il fait |
|---|---|
| **1. Textes de plus en plus longs** | 61, 250, 500, 1 000 et 2 000 caractères. À chaque niveau : pixels comparés à trois instants, puis natif et JavaScript, 6 secondes chacun |
| **2. Dix minutes d'animation** | La phrase, en natif, sans arrêt, avec une ligne de relevés par minute. Puis 50 montages et démontages du composant |
| **3. Vérifier après réouverture** | Pixels des trois scènes, puis vitesse de la phrase |

- **Vitesse et durées :** images par seconde, seconde la plus lente, plus longue attente, préparation, calcul, tracé, dessin.
- **Mémoire :** Java, native, JavaScript et application entière, avec les nettoyages (GC) et ceux qui bloquent. La mémoire du début et celle de la fin sont comparées après un nettoyage complet.
- **Téléphone :** batterie, température, état thermique.
- **Fermetures :** chaque ligne est enregistrée dans le téléphone. Après une fermeture imprévue, l'application dit pendant quel essai elle a eu lieu et le motif donné par Android (Android 11 ou plus récent). Rien n'est envoyé.

Pour que tout le texte reste visible dans le cadre fixe de 800 × 450, la taille des lettres diminue avec la longueur :

| Caractères | Taille | Lignes | Points animés | Données envoyées, une fois |
|---|---|---|---|---|
| 61 (phrase) | 60 | 3 | 7 279 | 249 Ko |
| 250 | 41 | 7 | 31 444 | 611 Ko |
| 499 | 28 | 9 | 61 191 | 790 Ko |
| 1 000 | 21 | 13 | 122 282 | 1 058 Ko |
| 1 999 | 15 | 19 | 245 146 | 1 094 Ko |

## 3. Fichiers créés

Dans `apps/mobile/src/` : `Limits.tsx` (page), `Endurance.tsx` (dix minutes, montages), `longTexts.ts` (textes), `journal.ts` et `journal.native.ts` (résultats conservés).

## 4. Fichiers modifiés

- `apps/mobile/src/` : `Speed.tsx`, `App.tsx`, `methods.ts`, `nativeScene.ts`, `nativeDrawing.ts`, `frameTimes.ts`, pour accepter les textes longs et les nouveaux relevés.
- `apps/mobile/modules/frame-times/` : relevés de mémoire, de batterie et de fermeture.
- `tools/check-apk.ts`, `tools/mobile.test.ts`, `.github/workflows/apk.yml`.

**Inchangés :** le moteur (`packages/`), les polices et le composant dessinateur (`modules/sinus-drawing/`), identique à `ded36d6`. Pas de paquet natif, d'iOS, de Lectio, de version publiée, ni de changement de visibilité.

## 5. Résultats mesurés

### Sur le Huawei, version précédente `ded36d6`

Valeurs transmises par l'utilisateur, essais de 6 secondes : bateau 60 images par seconde, mot 60, **phrase 50 à 54** contre 14 avec la méthode JavaScript, seconde la plus lente 43 à 49, 0 pixel différent.

### Sur Android simulés, version `d1dc27d`

**Ce ne sont pas des mesures de téléphone.** Les écrans simulés plafonnent vers 30 images par seconde. Seuls la fidélité, la stabilité et l'effet de la longueur y sont instructifs.

**Dix minutes d'animation**

| | Android 10 simulé | Android 15 simulé |
|---|---|---|
| Images par seconde, selon la minute | 23 à 24 | 28 à 29 |
| Seconde la plus lente | 18 | 23 |
| Plus longue attente | 150 ms | 167 ms |
| Première minute contre dernière | −0,4 % | +2,3 % |
| Calcul, tracé, dessin (médianes) | 0,7, 0,5 et 2,5 ms environ | 0,3, 0,4 et 5 ms environ |
| Nettoyages Java bloquants | 0 | 3 |
| Mémoire gardée après nettoyage : Java | +1,3 Mo | +2,9 Mo |
| Native | −11,0 Mo | −0,3 Mo |
| JavaScript | −0,8 Mo | +0,1 Mo |
| Application entière | +29,2 Mo | +42,9 Mo |
| Application entière pendant l'animation | 124 à 164 Mo | 122 à 180 Mo |
| Fermeture | Aucune | Aucune |

**50 montages et démontages :** Java 0,0 Mo sur les deux ; native +0,7 et +1,6 Mo ; application entière −15,0 et −6,6 Mo. Des scènes jamais libérées auraient coûté environ 12 Mo.

**Longueur du texte, images par seconde**

| Caractères | Android 10 : JavaScript | Android 10 : natif | Android 15 : JavaScript | Android 15 : natif |
|---|---|---|---|---|
| 61 | 15 | 24 | 16 | 22 |
| 250 | 9 | 22 | 8 | 21 |
| 500 | 7 | 21 | 5 | 20 |
| 1 000 | 4 | 19 | 6 | 15 |
| 2 000 | 2 | 15 | 4 | 16 |

**Durées du composant natif, médianes, Android 10 puis 15 simulés**

| Caractères | Préparation, une fois | Calcul par image | Tracé par image | Dessin par image |
|---|---|---|---|---|
| 61 | 53 puis 60 ms | 0,6 puis 0,3 ms | 0,5 puis 0,5 ms | 2,1 puis 10,1 ms |
| 250 | 100 puis 101 ms | 2,4 puis 3,1 ms | 2,9 puis 6,7 ms | 11,0 puis 20,6 ms |
| 500 | 145 puis 121 ms | 5,1 puis 3,2 ms | 5,5 puis 8,1 ms | 13,5 puis 22,1 ms |
| 1 000 | 185 puis 183 ms | 8,7 puis 10,1 ms | 8,7 puis 13,3 ms | 20,6 puis 32,5 ms |
| 2 000 | 142 puis 102 ms | 15,2 puis 10,2 ms | 19,1 puis 14,3 ms | 23,5 puis 33,2 ms |

À 2 000 caractères, la méthode JavaScript crée environ 55 Mo de mémoire Java **par image** ; le natif, au plus 0,13 Mo à tous les niveaux.

**Fidélité et réouverture**

| Contrôle | Résultat |
|---|---|
| Pixels, JavaScript contre natif, cinq longueurs | **0 différent sur 1 673 280** à chaque niveau, sur les deux Android |
| Application arrêtée de force pendant l'essai 1, puis rouverte | Résultats déjà enregistrés conservés, essai coupé signalé, pixels identiques |
| Retour à l'accueil, puis reprise | Pixels identiques, vitesse semblable |
| Motif de fermeture | Lu sur Android 15 ; « inconnue » sur Android 10, qui ne le donne pas |

**Contrôles habituels :** moteur 113 sur 113, paquet 6 sur 6, calcul en avance 5 sur 5, Expo 54 et 58 7 sur 7 chacun, pages et panne provoquée réussies sur les deux Android, iPhone simulé réussi.

### Conclusion, limitée aux simulateurs

- Pas de ralentissement progressif sur dix minutes.
- Pas de fuite visible dans les mémoires JavaScript et native. Java garde 1 à 3 Mo, sans que la cause soit établie.
- Le coût du natif augmente nettement avec la longueur. **À 2 000 caractères, calcul, tracé et dessin prennent ensemble environ 58 ms**, contre 16,7 ms disponibles pour 60 images par seconde et 33 ms pour 30.

## 6. Hypothèses, limites et problèmes

### Hypothèses, non démontrées

- **Application entière plus lourde après dix minutes :** Android garderait des pages mémoire libérées. Ce total redescend après les montages, et les mémoires gardées ne suivent pas. À confirmer sur le Huawei.
- **Textes longs sur le Huawei :** le natif devrait y dépasser le JavaScript, mais rien ne permet d'annoncer un nombre d'images par seconde.
- **Où se situe la limite pratique :** probablement entre 250 et 2 000 caractères. Seul le Huawei peut la fixer.

### Limites de ces essais

- Les textes longs rapetissent dans un cadre fixe. Une vraie page, avec des lettres de taille constante, demanderait plus de surface à dessiner : son coût n'est pas mesuré.
- La batterie et la chaleur d'un simulateur sont fictives.
- Les relevés eux-mêmes ont un coût, toutes les dix secondes ; il est indiqué sur chaque ligne.
- L'arrêt de force est provoqué par l'outil d'essai. Une fermeture décidée par EMUI ou par manque de mémoire n'a pas été reproduite.
- Relancer un essai sans fermer l'application remplace son résultat précédent.
- D'un passage à l'autre, un même simulateur varie de plusieurs images par seconde.

### Problèmes rencontrés

- **Premier relevé de mémoire trompeur** (version `dcdd678`) : il comparait des instants pris au hasard des nettoyages, et la mémoire JavaScript semblait monter de 9 à 17 Mo. Mesurée après nettoyage, elle ne monte pas. L'essai a été corrigé, puis entièrement refait.
- **Essai iPhone de cette première version** annulé par GitHub, faute de Mac disponible. Celui de `d1dc27d` a réussi.
- Les défauts A1 à A11 du plan sont toujours présents : l'étape 0 devait mesurer le prototype, pas le corriger.

## 7. Questions

Q8 dans [OPEN_QUESTIONS.md](../OPEN_QUESTIONS.md) : résultats des trois essais sur le Huawei.

## 8. Prochain travail recommandé

1. Faire les trois essais sur le Huawei : [marche à suivre](../../apps/mobile/README.md#mesurer-les-limites-du-composant-natif).
2. Écrire ces résultats ici.
3. **Aucune étape suivante sans autorisation.**

## 9. GitHub

- **Commits :** `dcdd678` (essais), `d1dc27d` (mémoire après nettoyage ; commit de l'APK).
- **GitHub Actions :** [52373433933](https://github.com/Masterservices/Sinusengine/actions/runs/52373433933)
- **Artefact :** [`sinus-demo-d1dc27d.apk`](https://github.com/Masterservices/Sinusengine/actions/runs/52373433933/artifacts/18084851759), 54 309 263 octets, disponible jusqu'au 28 mars 2027.
- **SHA-256 :** `203b67f65f4e1b0ceec93f03d92e1a0af7ed78f9ba7032db21fb81b80e075a7d`
