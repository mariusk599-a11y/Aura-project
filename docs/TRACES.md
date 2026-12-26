# Traces

Chaque réponse d'Aura reçoit un numéro, par exemple `AURA-TRACE-2026-000001`.

| Gardé | Jamais gardé |
|---|---|
| Canal, chemin suivi, plan, effort | La question et la réponse |
| Compétence, modèles appelés, outils | Le nom, l'adresse, le compte |
| Vérifications, erreurs réduites à un code | Le message d'erreur d'origine |
| Durées, appels, jetons estimés, nombre de sources | Les fichiers et la voix |

- **Accès** : serveur seulement. Aucun compte ne peut lire, modifier ou créer une trace. Le numéro n'est pas montré aux visiteurs.
- **Lien** : la trace connaît la conversation, pour disparaître avec elle.
- **Durée** : 30 jours.
- **Panne** : si la trace ne s'enregistre pas, la réponse part quand même.
- **Code** : `_shared/trace.ts`, migration `072_traces.sql`.
