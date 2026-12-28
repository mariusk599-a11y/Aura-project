# Écrire les prompts proposés par Aura

Tous les prompts de « Prompts et rôles » (`web/src/prompts.js`) suivent la même présentation : une phrase de rôle, puis des parties courtes avec un titre en majuscules et des listes à tirets.

```
Agis comme [rôle précis]. Objectif et contexte en une ou deux phrases.

CE QUE TU DOIS FAIRE
- Une action par ligne, dans l'ordre.

RÈGLES À RESPECTER
- Ne rien inventer ; dire ce qui est incertain.
- Poser une question s'il manque une information importante.

FORMAT DE TA RÉPONSE
- Ce que la personne doit recevoir, dans quel ordre.

AVANT DE RÉPONDRE
- Ce qu'il faut vérifier.
```

- Entre 600 et 1 700 caractères, français simple et professionnel, ton neutre.
- De 1 à 5 champs entre crochets, 40 caractères au plus chacun ; pas de crochets pour autre chose.
- Un rôle commence par « Agis comme » et reste valable toute la conversation ; un prompt est une demande unique et commence par l'action (« Rédige », « Compare »), jamais par « Tu es ».
- Un long contenu collé ([texte], [code], [faits]) va à la fin, sous un titre en majuscules.
- Ce qu'Aura fabrique (musique, objet, dessin, fichier) se demande en premier, sans remplacer le résultat par une description.
- Un titre court, qui dit exactement à quoi sert le prompt.
