# Réserve d'apprentissage

Textes officiels relevés chaque nuit (04 h 23 UTC) pour entraîner le modèle Aura de secours.

- Tables `reserve_sources` et `reserve_textes` (migration `058_reserve_apprentissage.sql`), réservées au serveur. La réserve ne sert jamais directement aux réponses.
- Relevé : fonction `aura-reserve`, logique dans `_shared/reserve.ts`. Au plus 12 nouveaux textes par source et par relevé ; les 3 000 plus récents sont gardés.
- Console : « Modèle Aura » → « Réserve d'apprentissage » (relever, mettre une source en pause, écarter un texte).
- Entraînement : « Télécharger la bibliothèque » inclut la réserve ; `preparer_donnees.py --depuis` fait passer les nouveautés d'abord.

## Sources retenues (licences vérifiées le 25 décembre 2026)
| Source | Langue | Réutilisation |
| --- | --- | --- |
| Commission européenne | français | CC BY 4.0 |
| NASA | anglais | textes sans droit d'auteur aux États-Unis |
| GOV.UK | anglais | Open Government Licence v3.0 |

Écartées : CNIL (licence qui interdit de modifier), economie.gouv.fr, NIH et USGS (refusent les relevés automatiques), NIST (licence des textes non confirmée).

## Grands fichiers officiels (hors de la base)
`modele/collecter.py` lit les fichiers complets publiés pour la réutilisation : fiches Service Public (Licence Ouverte 2.0, [conditions](https://www.service-public.gouv.fr/a-propos/donnees-ouvertes)) et résumés MedlinePlus (domaine public, [conditions](https://medlineplus.gov/about/using/usingcontent/)). Licences vérifiées le 25 décembre 2026. Ils servent seulement à l'entraînement et ne valident aucune compétence.

## Conversations
Aucune conversation n'entre dans la réserve. L'accord existe dans les Réglages, mais le tri et l'anonymisation restent à construire ; une relecture humaine sera nécessaire.
