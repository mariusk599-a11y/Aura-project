# Assistant de l'administrateur

Volet d'Aura Core (`_shared/assistant_admin.ts`), dans la discussion et dans la conversation orale. Lecture seule, sans modèle de langage.

- **« Fais-moi le point »** : ses rappels, ses tâches, son objectif, puis ce qui demande une action dans la console. Des nombres seulement, jamais le texte des autres personnes.
- **« C'est quoi l'examen de nuit ? »** : explique un mot de la console.
- **« Ouvre les réglages de la console »** : donne le lien du bon écran.
- **« Retrouve ma recherche sur… »** : ses propres conversations, avec un lien pour les rouvrir.
- **À la voix** : rappels et tâches, avec confirmation. Un e-mail ne part pas sur un « oui » entendu : il faut toucher **Envoyer**.

Droits : rôle administrateur vérifié par le serveur. Les nombres de la console exigent en plus le code à 6 chiffres ; il est vérifié par le service de connexion et n'entre jamais dans la discussion.
Limites : français seulement ; l'assistant ne modifie rien dans la console.
