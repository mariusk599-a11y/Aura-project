# Aura juge ses sources

Fichier : `_shared/jugement.ts`. Aucun modèle n'est appelé. Les contrôles déjà présents restent : tri par pertinence, fidélité aux sources, liens vérifiés, numéros inventés retirés.

| | Ce que fait Aura | Limite |
|---|---|---|
| 1 | Reconnaît ce qui a pu changer : prix, loi, âge légal, tarif, date limite, titulaire, version | Liste de mots, en français surtout |
| 2 | Place l'organisme officiel devant, sans jeter les autres | Les organismes connus sont dans `modeles.ts` |
| 3 | Ouvre jusqu'à deux pages et garde le passage utile, pour ce qui change et les démarches | Pas à l'oral ; un site peut refuser |
| 4 | Repère les textes recopiés : ils ne comptent que pour une source | Un article réécrit avec d'autres mots n'est pas reconnu |
| 5 | Regarde la date et le site qui donne un avis sur lui-même | Date parfois absente |
| 6 | Vérifie que chaque chiffre cité est dans la source dont il porte le numéro, et corrige le numéro | Ne prouve pas que la source dit vrai |
| 7 | Dit en une phrase quand l'information vient de sources anciennes ou peu sûres | En français |

**Journal.** `aura-sources` et `aura-citations` : des nombres seulement, jamais le texte.
**Tests.** `tests/jugement_test.ts` et « sources » dans `tests/applications_test.ts`, avec un moteur de recherche et un modèle simulés.
