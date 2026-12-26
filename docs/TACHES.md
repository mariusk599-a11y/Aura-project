# Demandes composées, tâches programmées, missions longues, relecture finale

## Demande composée (étape 6)
« Écris un article, résume-le et traduis le résumé » : `_shared/parties.ts` découpe la demande sans modèle. Une seule réponse traite tout ; chaque partie est contrôlée, et seule une partie absente est écrite à part, deux essais au plus. Ce qui manque encore est dit (« Fait en partie »).

## Tâches programmées et missions longues (étape 7)
- **Demander** : « Chaque matin à 7 h, résume-moi l'actualité » ; « Fais une recherche approfondie sur… », « Écris un guide en 8 chapitres ». L'horaire est lu par `_shared/taches.ts`, sans modèle, en français seulement. Programmer demande un compte Premium (ou administrateur) ; une mission longue reste ouverte à tous. Les tâches créées avant cette règle continuent. À la fin de l'abonnement, une tâche est mise en pause, jamais supprimée.
- **Exécuter** : la tâche planifiée `aura-taches` regarde chaque minute s'il y a du travail et n'appelle la fonction `aura-taches` que dans ce cas. Le travail est fait au nom de la personne, sans droit d'administrateur. Aucune action extérieure (paiement, publication) n'est possible ; seul un rappel de l'administrateur envoie un e-mail, à sa propre adresse.
- **Rappel** : « Rappelle-moi demain à 9 h de… » ; déposé dans la conversation, sans modèle.
- **Mission longue** : `_shared/mission_longue.ts` fait un plan, puis une partie à la fois, contrôlée et enregistrée. Une pause ou une panne reprend à la partie en attente. Le résultat est un fichier Word ou PDF, avec ses sources.
- **Budget** : 30 appels, 4 recherches web, 20 minutes de travail (pauses non comptées), aucun service payant. Au-delà, les parties faites sont remises et le reste est annoncé.
- **Limites** : 5 tâches programmées par compte, 2 missions longues par jour et par personne.
- **Panne** : trois essais (huit pour une mission longue), puis l'échec est écrit dans la conversation.
- **Suivre, mettre en pause, supprimer** : menu « Tâches ». Table `taches`, migration `066_taches.sql`.
- **Tout arrêter** : `select cron.unschedule('aura-taches');`

## Revue de presse par région
« Chaque jour à minuit, résume-moi l'actualité de l'Afrique de l'Ouest » : `_shared/revue.ts`. Monde entier, Occident, continents, 24 parties de continent, pays nommés, ou sujet (25 sujets, d'économie à insolite) ; aussi dans la conversation, sans programmer.
- Les nouvelles viennent de la veille (`news_items`, relevée toutes les 30 minutes), pas du modèle. Le code les range par lieu, écarte les doublons et choisit les plus reprises.
- Le modèle les résume en français. Une ligne contenant un chiffre absent de la dépêche est refusée : le titre d'origine est donné à la place.
- « ◦ » marque une nouvelle donnée par un seul média. Une région sans nouvelle est nommée.
- Le même résumé sert à tous pendant trois heures. Fils par région : migration `067_actualites_regions.sql`, par sujet : `068_actualites_themes.sql` et `069_actualites_cent_fils.sql` (151 fils en tout).

## Relecture finale (étape 9)
`_shared/coherence.ts` relit la réponse comme un tout. Sans modèle : numérotation, nombre annoncé, idée en double. Avec un modèle, si besoin : « tu » et « vous » mélangés, passage dans une autre langue, renvoi à un tableau absent, phrase coupée. La réécriture n'est gardée que si nombres, liens et sources sont inchangés.

## Limites connues
Pas de notification quand l'application est fermée : le résultat attend dans la conversation. L'horaire n'est compris qu'en français.
