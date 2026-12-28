# État des jalons

| Jalon | État | Rapport |
|---|---|---|
| M0 Audit | Terminé | [M0](reports/M0_AUDIT_REPORT.md) |
| M1 Architecture du Core | Terminé | [M1](reports/M1_CORE_ARCHITECTURE_REPORT.md) |
| M2 Ondes et formats | Terminé | [M2](reports/M2_WAVE_FORMATS_REPORT.md) |
| M3 Typographie | Terminé, sauf `ecris()` : besoin partiellement non satisfait, sujet ouvert | [M3](reports/M3_TYPOGRAPHY_REPORT.md) |
| M4 Formes et mouvement | Terminé | [M4](reports/M4_SHAPE_MOTION_REPORT.md) |
| M5 Base du lecteur PDF | Hors dépôt : Lectio | |
| M6 Lecture adaptative | Hors dépôt : Lectio | |
| M7 Mobile et optimisation | En cours, pour la partie moteur : APK et essais automatiques prêts, animation lettre par lettre optimisée mais non validée : 14 images par seconde sur téléphone pour une phrase, 50 à 54 avec un prototype natif dont les limites restent à mesurer | [M7](reports/M7_MOBILE_DEMO_REPORT.md), [fluidité](reports/M7_ANIMATION_PERFORMANCE_REPORT.md), [affichage](reports/M7_RENDERING_PHASES_REPORT.md), [composant natif](reports/M7_NATIVE_COMPONENT_REPORT.md), [ses limites](reports/M7_NATIVE_LIMITS_REPORT.md) |
| M8 Validation et version candidate | Non commencé, pour la partie moteur | |

**Livraison 0.1.0 :** [plan](RELEASE_PLAN.md) validé sous conditions. Publication bloquée tant que le titulaire des droits n'est pas confirmé. Intégration dans Lectio à décider après la démonstration.

M5 et M6 concernent le lecteur, développé dans le dépôt séparé Lectio (décision D14). Les mesures sur téléphone relèvent de M7 : voir [les essais mobiles](MOBILE_TESTS.md).

Audio et Composition font partie de la spécification, mais d'aucun jalon : à planifier.
