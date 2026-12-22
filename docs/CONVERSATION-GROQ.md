# Aura qui converse : modèle hébergé gratuit (Groq)

Quand le secret `GROQ_API_KEY` est posé dans Supabase, toute question passe par un modèle de langage ouvert
hébergé chez Groq (offre gratuite) : Aura comprend, reformule, discute, et décide elle-même d'utiliser les
passages trouvés par la recherche. Les sources ne s'affichent que si la réponse les cite.

Restent sans modèle, exacts et immédiats : calculs et conversions, message de détresse, refus des données
privées et des secrets, budgets. Si Groq ne répond pas ou si le quota du jour est atteint, la réponse sourcée
habituelle est donnée à la place.

## Réglages (secrets des fonctions Supabase)
| Nom | Rôle | Défaut |
|---|---|---|
| `GROQ_API_KEY` | clé du compte Groq (obligatoire) | — |
| `GROQ_MODELS` | modèles essayés dans l'ordre (le suivant prend le relais en cas de quota) | `openai/gpt-oss-120b,qwen/qwen3.8-27b,openai/gpt-oss-20b` |
| `AURA_HOSTED_DAILY_CAP` | réponses par jour pour tout le site | 280 |
| `AURA_HOSTED_PER_USER_MIN` | réponses par minute et par personne | 8 |

## Limites à connaître
- Offre gratuite : environ 100 réponses par jour et par modèle (vérifier la page « Limits » du compte Groq).
- Les questions et l'historique récent de la conversation sont envoyés à Groq : à mentionner dans la politique de confidentialité.
- Indépendance : remplaçable à tout moment par un serveur Ollama à vous (catalogue de modèles de la console).

## Déploiement
La fonction `aura-fiches` est déployée en important le code de ce dépôt public à un commit précis
(`raw.githubusercontent.com/.../<commit>/supabase/functions/aura-fiches/index.ts`) : changer le commit pour redéployer.
