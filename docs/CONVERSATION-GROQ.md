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

## Relais entre services gratuits
Ordre : Groq → Cerebras → SambaNova → NVIDIA → OpenRouter (modèles « :free » seulement) → Hugging Face
→ Cloudflare → Mistral → Gemini (ces deux derniers peuvent réutiliser les conversations sur leur offre gratuite).
Secrets : `GROQ_API_KEY`, `CEREBRAS_API_KEY`, `SAMBANOVA_API_KEY`, `NVIDIA_API_KEY`, `OPENROUTER_API_KEY`,
`HF_API_KEY`, `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`, `MISTRAL_API_KEY`, `GEMINI_API_KEY`.
Les modèles sont choisis au démarrage dans la liste publiée par chaque service (`<SERVICE>_MODELS` pour les imposer).
Le journal « aura-fournisseurs » de la fonction indique, sans aucune clé, quels services répondent et quels modèles sont retenus.

GitHub Models a été fermé par GitHub le 30 juillet 2026 : il n'est plus utilisé.

## Recherche web (Tavily)
Secret `TAVILY_API_KEY` (clé « tvly-… », offre gratuite mensuelle). Aura cherche sur le web seulement pour l'actualité,
un sujet daté ou récent, ou quand sa bibliothèque n'a rien de fiable ; jamais pour bavarder, un calcul ou une rédaction.
Au plus 5 résultats, nettoyés et présentés au modèle comme données ; seules les sources citées s'affichent.
Plafond `AURA_WEB_DAILY_CAP` (30 recherches par jour par défaut, pour tenir le quota mensuel gratuit).
SearXNG local n'est pas utilisé : le serveur d'Aura (Supabase) ne peut pas joindre une machine personnelle.

## « Ce modèle uniquement » (administrateur)
Dans la feuille « Choisir un modèle », l'administrateur peut interdire tout remplaçant (`modele_seul`). Le serveur vérifie le rôle ; en cas de panne ou de limite atteinte, la raison est affichée et rien d'autre ne rédige la réponse. La relecture par un autre modèle est aussi coupée. L'oral, les photos jointes, les images et les vidéos gardent leurs propres services. Il n'existe volontairement pas de réglage pour tout le site : une limite atteinte rendrait Aura muette pour tous.
