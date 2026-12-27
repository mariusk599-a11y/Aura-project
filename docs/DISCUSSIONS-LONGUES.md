# Longues discussions

Aura relit toute la conversation, à l'écrit comme à l'oral.

1. Tant que la conversation tient dans la place des modèles, tous les messages sont envoyés.
2. Avant qu'elle ne déborde, son début est résumé après une réponse, sans faire attendre. Le résumé remplace les anciens messages ; tous les suivants sont envoyés.
3. En attendant un résumé, les messages les plus anciens sont raccourcis. Aucun n'est laissé de côté.

« Compacte la discussion » ou « /compact » lance le résumé tout de suite et montre ce qui est gardé.

- Aucun message n'est effacé ni modifié : la personne garde tout à l'écran.
- Un nombre absent de la discussion fait retirer sa ligne du résumé.
- Un ancien message modifié ou effacé : le résumé est jeté, puis refait.
- Le résumé est lu par le serveur seul et disparaît avec la conversation.

Réglages : `supabase/functions/_shared/compacter.ts`. Table : `discussions_compactees` (migration 075).
