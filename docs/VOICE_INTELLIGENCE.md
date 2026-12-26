# Aura Voice : la voix d'Aura Core

Aura Voice n'est pas un modèle conversationnel : c'est une interface vocale au service d'Aura Core, le cerveau conversationnel. La parole devient du texte, ce texte entre dans Aura Core (`aura-fiches`), et la réponse d'Aura Core est lue à voix haute. Détails techniques : `VOIX.md`.

## Architecture à respecter (demande du 26/12/2026)

```mermaid
flowchart TB
    U["Utilisateur"] --> V["AURA VOICE"] --> A["Capture audio"] --> S["Reconnaissance vocale STT"] --> L["Intelligence linguistique"] --> C["AURA CORE"]
    C --> M["Mémoire et contexte"] --> R["Raisonnement central"]
    C --> R
    C --> T["Outils et compétences"] --> R
    R --> G["Génération de réponse"] --> P["Synthèse vocale TTS"] --> U
    Q["Voice Quality Engine"] -.-> S
    Q -.-> L
    Q -.-> P
```

Première victoire attendue : parler naturellement en français, être bien transcrit, recevoir la réponse d'Aura Core et l'entendre, sans intervenir une deuxième fois. Les autres langues viennent après.

Une compilation ou des tests réussis ne suffisent pas à déclarer Aura Voice terminé : il faut un essai réel, sur un vrai téléphone.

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
| Les paroles d'Aura ne se mélangent pas à celles de la personne | En place et testé en simulation : ses mots sont retirés de la phrase entendue et ne servent plus d'aide à la transcription ; à confirmer sur un vrai téléphone |
| Modèle vocal propre à Aura | À faire : étapes V1 à V5 de `CAHIER_DES_CHARGES_MAITRE.md` |
| « Réécouter » quand la voix échoue | En place : le texte reste à l’écran, un appui relit |
| Mots personnels appris avec accord | À faire |
| Tableau de bord de la voix | À faire |
| Choix du moteur selon les mesures | À faire, après le tableau de bord |

## Règles

- Aucun enregistrement n'est gardé et aucun texte n'est écrit dans les journaux.
- Aura n'apprend rien d'une personne sans son accord, et ne modifie jamais son code ni ses droits.
- Les langues que le moteur comprend mal sont dites comme telles (`LANGUES_AFRICAINES.md`).
- Aucun bouton pour couper Aura ou le micro : parler suffit (demande du 24/12/2026, confirmée le 26/12/2026).
