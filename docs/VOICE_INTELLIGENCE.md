# Aura Voice : la voix d'Aura Core

Aura Voice n'est pas une deuxième IA. La parole devient du texte, ce texte entre dans Aura Core (`aura-fiches`), et la réponse d'Aura Core est lue à voix haute. Détails techniques : `VOIX.md`.

## Qui fait quoi

| Rôle demandé | Dans le projet |
|---|---|
| Capture du son | `web/src/ecoute.js`, `micro.js`, `vad.js` |
| Reconnaissance de la parole | `aura-media` (moteur principal, moteur de secours) |
| Langue | `_shared/ecoute.ts`, `_shared/langue.ts` |
| Tour de parole, interruption, lecture | `web/src/oral.js` |
| Entrée dans Aura Core | `aura-fiches`, champ `voice` : même fil, même mémoire, mêmes règles |
| Voix | `web/src/voix.js` (voix naturelles), voix du téléphone, `voix-choix.js` |

## État

| Exigence | État |
|---|---|
| Une seule intelligence, contexte commun texte et voix | En place |
| Langue d'origine gardée, traduction seulement sur demande | En place ; une phrase étrangère mal entendue ne change plus la langue |
| Écoute identique sur tout appareil | Testée dans un navigateur simulé ; à confirmer sur de vrais appareils |
| Interruption, pause, reprise, phrase incomplète | En place |
| Lecture relancée si la voix ne démarre pas | En place |
| Rappels et tâches à voix haute | En place : confirmation de l'administrateur, rien sur une phrase mal entendue |
| E-mail à voix haute | Refusé exprès : un e-mail se relit avant de partir |
| Bouton « relire » quand la voix échoue | À faire |
| Mots personnels appris avec accord | À faire |
| Tableau de bord de la voix | À faire |
| Choix du moteur selon les mesures | À faire, après le tableau de bord |

## Règles

- Aucun enregistrement n'est gardé et aucun texte n'est écrit dans les journaux.
- Aura n'apprend rien d'une personne sans son accord, et ne modifie jamais son code ni ses droits.
- Les langues que le moteur comprend mal sont dites comme telles (`LANGUES_AFRICAINES.md`).
- Demande du 24/12/2026, toujours valable : aucun bouton pour couper Aura ou le micro ; parler suffit. La demande du 26/12/2026 en cite un : à trancher avec l'administrateur.
