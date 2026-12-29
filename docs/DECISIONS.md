# Décisions

Les choix techniques détaillés sont dans [SINUS_ARCHITECTURE.md](SINUS_ARCHITECTURE.md).

| N° | Date | Décision | Origine | Raison |
|---|---|---|---|---|
| D1 | 2026-12-28 | Repartir du code de Modulo, copié dans `legacy/` | Accord de l'utilisateur | Il fonctionne et ses courbes sont précises |
| D2 | 2026-12-28 | Écrire le moteur en TypeScript | Accord de l'utilisateur | Même langage que l'original, vérifiable, utilisable dans le navigateur |
| D3 | 2026-12-28 | Fréquence en cycles, conversion explicite depuis l'original | Spécification | Formule `a·sin(2πft + p)` |
| D4 | 2026-12-28 | Vérifier la tolérance de l'encodeur par défaut | Technique | L'original la dépassait sur certains contours |
| D5 | 2026-12-28 | Suivre les jalons M0 à M8 ; ils remplacent les étapes 0 à 5 | Spécification | Nouvelle version de la spécification |
| D6 | 2026-12-28 | Garder Core, Shape et Typography, écrits avant M0, et combler leurs écarts jalon par jalon | Technique | Règle « préserver le code qui fonctionne » |
| D7 | 2026-12-28 | Regrouper la documentation dans `docs/` | Spécification | Chemins demandés |
| D8 | 2026-12-28 | Rédiger la documentation en français | Technique | Langue de travail de l'utilisateur et des documents existants |
| D9 | 2026-12-28 | ~~Construire le lecteur PDF dans ce dépôt, dans `apps/reader`~~ **Annulée, remplacée par D14** | Réponse à Q2 mal interprétée | La réponse « Sinusengine » désignait le moteur, pas la place du lecteur |
| D10 | 2026-12-28 | Métadonnées au niveau du signal, en JSON, dans une version 2 de Precision | Technique | Extensible sans dépendance ; les fichiers sans métadonnées restent en version 1 |
| D11 | 2026-12-28 | Blocs pairs ignorables, impairs indispensables | Technique | Un ancien lecteur ne se trompe jamais en silence |
| D12 | 2026-12-28 | Garder le format de 3 octets à part, pour l'échange avec `legacy/`, et Compact comme format compact officiel | Technique | À garantie égale, même taille par onde ; Compact a une version et accepte toutes les fréquences |
| D13 | 2026-12-28 | Lancer types, compilation et tests sur GitHub à chaque envoi | Réponse de l'utilisateur à Q4 | Détecter une erreur dès l'envoi |
| D14 | 2026-12-28 | Sinusengine est un moteur mathématique universel et indépendant. Lectio est développé dans un dépôt GitHub séparé. Aucun lecteur PDF ici | Décision de l'utilisateur | Voir [la séparation avec Lectio](SINUS_ARCHITECTURE.md#séparation-avec-lectio) |
| D15 | 2026-12-28 | Ligatures actives par défaut seulement si le style n'écarte pas les lettres | Technique | Une ligature ne s'étire pas ; c'est aussi la règle de CSS. L'aspect des quatre autres styles ne change pas |
| D16 | 2026-12-28 | Tests d'images par un traceur logiciel, sans navigateur | Technique | Résultat identique partout, aucune dépendance ; comparé une fois à Chromium |
| D17 | 2026-12-28 | Ne pas intégrer la grille 4×6 à Typography | Technique | 38 signes, ni accents ni ponctuation, « O » et « 0 » identiques. Voir [l'évaluation](SINUS_GLYPH_SPEC.md#évaluation-de-la-grille-46) |
| D18 | 2026-12-28 | Un mouvement est une donnée sans état ; l'application fournit l'instant | Technique | Reproductible, enregistrable en JSON, lisible dans n'importe quel ordre |
| D19 | 2026-12-28 | Laisser l'ondulation de Typography telle quelle, à côté de la déformation générale de Shape | Technique | Elle est testée et rapide ; la remplacer ne changerait rien au résultat |
| D20 | 2026-12-28 | Livrer le moteur en un paquet versionné, joint à une GitHub Release du dépôt privé. Jamais sur npm public. Aucun secret dans le code | Décision de l'utilisateur | Lectio doit pouvoir utiliser une version précise et stable |
| D21 | 2026-12-28 | Licence propriétaire, tous droits réservés, et dépôt privé. L'utilisateur change lui-même la visibilité | Décision de l'utilisateur | Exploitation commerciale. Les polices restent sous leur licence OFL |
| D22 | 2026-12-28 | Ne pas reconstruire `ecris()` sans accord ; ne pas tenir la grille 4×6 pour sa définition | Décision de l'utilisateur | L'original est introuvable. Voir [la recherche](ECRIS_SEARCH.md) |
| D23 | 2026-12-28 | Garder Sinusengine et Lectio publics pour le moment, et réévaluer plus tard. Suspend la partie « dépôt privé » de D20 et D21 | Décision de l'utilisateur | Selon la stratégie commerciale. La licence propriétaire ne change pas |
| D24 | 2026-12-28 | Ne jamais publier de secret, de donnée personnelle ni de configuration sensible | Décision de l'utilisateur | Dépôt public. L'historique complet a été vérifié ce jour : rien trouvé |
| D25 | 2026-12-28 | Publier une version seulement à la main, après accord. Le code du projet s'exécute sans droit d'écriture | Technique | Une version ne se reprend pas |
| D26 | 2026-12-28 | Conserver la recherche `ecris()` et ne pas tenir le besoin initial pour entièrement satisfait | Décision de l'utilisateur | Reconstruction possible plus tard |
| D27 | 2026-12-28 | Licence propriétaire provisoire, avec un champ réservé au titulaire. « Masterservices » n'est pas un nom légal confirmé | Décision de l'utilisateur | Le titulaire reste à décider |
| D28 | 2026-12-28 | Paquet public téléchargé sans jeton. Valider le plan avant toute publication ou intégration | Décision de l'utilisateur | Une Release publique ne demande aucun accès |
| D29 | 2026-12-28 | Bloquer la publication tant que le titulaire des droits n'est pas confirmé dans `LICENSE` | Décision de l'utilisateur | L'action de publication le vérifie, dans le dépôt puis dans le paquet |
| D30 | 2026-12-28 | Une application de démonstration indépendante, qui utilise le paquet réel. Ni Lectio, ni partie du paquet | Décision de l'utilisateur | Voir ce que le moteur sait faire avant de décider d'une intégration |
| D31 | 2026-12-28 | Mêmes contrôles sur Node, Hermes, simulateurs et téléphones, avec un écart admis d'un milliardième | Technique | Deux appareils peuvent arrondir différemment le dernier chiffre d'un sinus |
| D32 | 2026-12-28 | Fournir la démonstration en APK autonome, comme artefact GitHub Actions. Ni Release, ni tag | Décision de l'utilisateur | Essayer sur un vrai Android sans ordinateur |
| D33 | 2026-12-28 | Garder les 21 images par seconde comme problème ouvert. L'animation lettre par lettre n'est pas validée avant les essais réels | Décision de l'utilisateur | Un simulateur n'est pas un téléphone |
| D34 | 2026-12-28 | Signer l'APK d'essai avec la clé d'essai publique d'Expo, et ne demander aucune autorisation | Technique | Aucun secret à garder. Ne convient pas à une vraie version |
| D35 | 2026-12-28 | Optimiser le calcul des lettres animées sans changer aucun tracé, avec une comparaison automatique contre l'ancienne méthode | Décision de l'utilisateur | La précision passe avant la vitesse |
| D36 | 2026-12-28 | Pas de React Native Skia, ni de réduction automatique de qualité, avant l'essai de l'APK sur téléphone | Décision de l'utilisateur | Mesurer d'abord ce que le calcul seul apporte |
| D37 | 2026-12-28 | Garder l'ancienne méthode dans la démonstration, et lire les durées de dessin fournies par Android | Technique | Comparer avant et après sur le même téléphone. Rien n'est ajouté au moteur |
| D38 | 2026-12-28 | Mesurer chaque niveau d'optimisation de l'affichage seul : d'abord les mesures, puis le calcul en avance, puis le composant Android | Décision de l'utilisateur | Connaître le gain propre de chacun |
| D39 | 2026-12-28 | Chronométrer react-native-svg par une copie modifiée, dans l'APK d'essai seulement | Technique | Seule façon de séparer lecture, objets et dessin. Aucune instruction d'origine retirée |
| D40 | 2026-12-28 | Essayer un composant Android natif, dans la démonstration seulement | Décision de l'utilisateur | Viser 30 images par seconde stables pour la phrase, sans changer le moteur ni le rendu |
| D41 | 2026-12-28 | Autoriser seulement l'étape 0 du plan natif : mesurer les limites du prototype dans la démonstration, puis s'arrêter | Décision de l'utilisateur | Mesurer avant toute architecture définitive |
| D42 | 2026-12-29 | Auditer les textes longs sur une branche isolée, avec les optimisations à côté de la référence. Aucune n'est intégrée sans accord | Décision de l'utilisateur | Mesurer d'abord, garder 0 pixel différent |
