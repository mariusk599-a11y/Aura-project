# Suite donnée à l'audit externe

L'audit a proposé des fichiers (`aura-answer/index.ts`, `search-fusion.ts`, `guard.ts`, `015_securite.sql`).
Ils ont été comparés au code réel d'Aura avant toute modification.

## Appliqué (en ligne)

| Point | Ce qui a été fait |
|---|---|
| Limites de débit | Compteur atomique `hit_rate` (table `rate_hits`, inaccessible aux clients) : par connexion (minute et jour, plus strict pour les invités) et plafond global du jour. Refus en cas de doute. |
| Veille ouverte au public | `aura-veille` exige désormais le secret de la tâche planifiée (généré dans la base, rangé dans Vault, jamais affiché) ou la clé de service. Les appels publics reçoivent 401. |
| Mot de passe du serveur de modèles | Rangé dans Vault (`llm_server_token`), plus dans la table des réglages. |
| Adresse du serveur de modèles | Refus de http, des adresses privées et internes, des adresses IP, des identifiants dans l'adresse et des domaines Supabase (protection SSRF). |
| Journal d'administration | En ajout seul : modification et suppression refusées. |
| Comptes invités | Suppression automatique des invités inactifs depuis 30 jours. |

## Non appliqué, et pourquoi

| Proposition | Raison |
|---|---|
| `aura-answer` avec OpenRouter, Perplexity et Brave | Demande trois clés payantes ; Aura fonctionne aujourd'hui sans clé. Prêt à l'activer si vous créez ces comptes. |
| Retirer en bloc les droits d'exécution des fonctions | Déjà le cas : seules `aura_models_public`, `aura_claim_admin` et `aura_delete_my_data` sont appelables par les clients, comme prévu. |
| `search_path = ''` sur les anciennes fonctions | Elles fixent déjà `search_path = public, pg_temp`, ce qui protège contre le détournement. Les nouvelles fonctions utilisent `''`. |

## Deuxième série (Gemini, puis module anti-SSRF)

| Point | Suite |
|---|---|
| Déploiement automatique | `.github/workflows/deploy-supabase.yml` : tests puis déploiement des 6 fonctions à chaque envoi sur `main`. Il faut ajouter le secret GitHub `SUPABASE_ACCESS_TOKEN` ; sans lui, seuls les tests tournent. Les migrations restent appliquées à la main. |
| Secret de la veille | Déjà fait (secret dans Vault, voir plus haut). |
| Questions sans réponse | Table `unanswered_queries` (sans identifiant d'utilisateur, effacée après 90 jours), visible dans la console : onglet « À améliorer ». |
| Instructions cachées dans les sources | Les extraits envoyés à un modèle sont enfermés dans des balises `<sources>` nettoyées ; règle renforcée dans le texte d'instructions. |
| SSRF | Module `_shared/ssrf.ts` fourni, adopté avec ses tests (11) ; branché sur tous les appels au serveur de modèles. |
| Précision | Corrigé en passant : « permis de pêche à Sassandra » donnait un article sur Annecy, « Comment fonctionne la photosynthèse ? » une section sur une limace de mer. |
