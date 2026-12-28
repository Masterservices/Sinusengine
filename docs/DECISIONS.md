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
| D9 | 2026-12-28 | Construire le lecteur PDF dans ce dépôt, dans `apps/reader` | Réponse de l'utilisateur à Q2 | Le moteur change encore souvent |
| D10 | 2026-12-28 | Métadonnées au niveau du signal, en JSON, dans une version 2 de Precision | Technique | Extensible sans dépendance ; les fichiers sans métadonnées restent en version 1 |
| D11 | 2026-12-28 | Blocs pairs ignorables, impairs indispensables | Technique | Un ancien lecteur ne se trompe jamais en silence |
| D12 | 2026-12-28 | Garder le format de 3 octets à part, pour l'échange avec `legacy/`, et Compact comme format compact officiel | Technique | À garantie égale, même taille par onde ; Compact a une version et accepte toutes les fréquences |
| D13 | 2026-12-28 | Lancer types, compilation et tests sur GitHub à chaque envoi | Réponse de l'utilisateur à Q4 | Détecter une erreur dès l'envoi |
