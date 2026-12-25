# Réserve d'apprentissage

Textes officiels relevés chaque nuit (04 h 23 UTC) pour entraîner le modèle Aura de secours.

- Tables `reserve_sources` et `reserve_textes` (migration `058_reserve_apprentissage.sql`), réservées au serveur. La réserve ne sert jamais directement aux réponses.
- Relevé : fonction `aura-reserve`, logique dans `_shared/reserve.ts`. Chaque nuit, au plus 12 nouveautés et 12 textes d'archives par source (la page d'archives avance d'une par nuit) ; les 3 000 plus récents sont gardés.
- Console : « Modèle Aura » → « Réserve d'apprentissage » (relever, mettre une source en pause, écarter un texte).
- Entraînement : « Télécharger la bibliothèque » inclut la réserve ; `preparer_donnees.py --depuis` fait passer les nouveautés d'abord.

## Sources retenues (licences vérifiées le 25 décembre 2026)
| Source | Langue | Réutilisation |
| --- | --- | --- |
| Commission européenne | français | CC BY 4.0 |
| NASA | anglais | textes sans droit d'auteur aux États-Unis |
| GOV.UK | anglais | Open Government Licence v3.0 |
| eLife (résumés scientifiques grand public) | anglais | [CC BY 4.0](https://elifesciences.org/terms) |

Écartées : CNIL (licence qui interdit de modifier), economie.gouv.fr, NIH et USGS (refusent les relevés automatiques), NIST, ECDC et NSF (licence des textes non confirmée), EU-OSHA (fil vide).

## Grands fichiers officiels (hors de la base)
`modele/collecter.py` lit les fichiers complets publiés pour la réutilisation : fiches Service Public (Licence Ouverte 2.0, [conditions](https://www.service-public.gouv.fr/a-propos/donnees-ouvertes)) et résumés MedlinePlus (domaine public, [conditions](https://medlineplus.gov/about/using/usingcontent/)). Licences vérifiées le 25 décembre 2026. Ils servent seulement à l'entraînement et ne valident aucune compétence.

## Exemples de raisonnement
`collecter.py --raisonnement` prend des réponses écrites par des personnes, jamais par une autre IA : [OASST2](https://huggingface.co/datasets/OpenAssistant/oasst2) (Apache 2.0, français, bien notées par leurs relecteurs), [Aya](https://huggingface.co/datasets/CohereLabs/aya_dataset) (Apache 2.0, français) et [GSM8K](https://github.com/openai/grade-school-math) (MIT, calculs expliqués pas à pas, anglais). Un tiers des exemples au plus, dont trois dixièmes en anglais. Une réponse de bénévole copiée d'une IA sans le dire ne peut pas être détectée à coup sûr.

## Contrôle avant entraînement
`modele/enrichir_donnees.py` (lancé par `kaggle.sh`) ajoute calculs, logique et pièges générés avec une réponse exacte, retire les doublons et toute question proche de l'examen (`eval/`), et sépare entraînement et validation par document. Les exemples d'urgence restent écartés tant qu'une personne compétente ne les a pas relus.

`modele/exemples_comportement.py` ajoute des consignes précises, des raisonnements et des conversations suivies, tous calculés par programme ; `collecter.py` y joint des réponses écrites par des bénévoles dans 12 autres langues (Aya, Apache 2.0). Les énigmes de l'examen ne sont pas reprises.

## Conversations
Aucune conversation n'entre dans la réserve. L'accord existe dans les Réglages, mais le tri et l'anonymisation restent à construire ; une relecture humaine sera nécessaire.
