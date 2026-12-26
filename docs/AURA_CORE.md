# Aura Core : les étapes et leurs fichiers

Monolithe modulaire : un seul projet, un fichier par rôle dans `supabase/functions/_shared/`. Les noms de référence ci-dessous correspondent à des fichiers existants ; rien n'a été renommé ni déplacé.

| Référence | Fichier réel |
|---|---|
| orchestrator | `aura-fiches/fiches.ts` |
| intent-engine | `intention.ts` |
| planner | `planificateur.ts`, `noyau.ts` |
| router | `routeur.ts` |
| executor | `executeur.ts`, `outils.ts` |
| verifier | `verificateur.ts`, `relecture.ts`, `jugement.ts`, `resoudre.ts` |
| recovery | `reprise.ts` (outil en panne), `redacteur.ts` (phrase fausse), `retour.ts` (preuve manquante) |
| response-engine | `restitution.ts`, `coherence.ts`, `parties.ts`, `mission.ts` |
| providers | `fournisseurs.ts`, `heberge.ts` |
| tools | `web.ts`, `liens.ts`, `calcul.ts`, `fichiers.ts` |
| memory / security | `memoire.ts` / règles de la base, `executeur.ts` |

## Niveau 7 : Aura Response Engine
| Exigence | Comment |
|---|---|
| Claire, structurée | `coherence.ts` : ton, langue, numérotation, doublons |
| Complète, adaptée | `parties.ts` et `ecartsDemande` : partie, nombre ou forme demandés et absents |
| Sources si nécessaire | `jugement.ts` : seulement quand la réponse s'y appuie |
| Limites dites | `signaler`, `reserveSources` : une ligne simple |
| Réussi / échoué | `restitution.ts` : le journal des outils décide ; un échec tu par la réponse est ajouté (« Fait en partie. Reste : … ») |
| Actions de l'administrateur | `actions_admin.ts` : voir `docs/ACTIONS.md` |
| Aucune fausse action | `actionsFausses` : envoi, achat, réservation, appel, dépôt, publication, suppression, programmation, lecture, promesse de revenir |

Limites : les fausses actions sont reconnues à leur tournure, en français et, pour les principales, en anglais. Réponses de code et images : non couvertes par ce contrôle. À l'oral, un échec d'outil n'ajoute pas de ligne.
