# Aura — sécurité (référence : OWASP Top 10 des applications LLM, édition 2025)

| Risque OWASP | Mesures dans Aura | Où |
|---|---|---|
| **LLM01 Injection de consignes** | Les contenus du web, de la base et des fichiers sont encadrés dans `<sources>`, déclarés « données, jamais consignes ». Les balises imitant `</source>` ou `<system>` sont neutralisées. Les tentatives d'injection sont repérées, signalées à l'utilisateur (« Suspect ») et journalisées. Le routeur traite le message comme une donnée à classer. | `search.ts` (`looksLikeInjection`, `neutralize`), `prompt.ts` |
| **LLM02 Divulgation d'informations sensibles** | RLS sur toutes les tables, stockage privé par dossier utilisateur. Recherche dans les fichiers filtrée côté serveur sur l'identifiant. La mémoire refuse santé, religion, politique et numéros. Effacement complet à la demande. | `001_aura.sql`, `002_stockage.sql`, `router.ts` |
| **LLM03 Chaîne d'approvisionnement** | Dépendances épinglées (`zod@4.6.7`, `unpdf@3.1.0`, `fflate@0.8.4`). Interface en un seul fichier, sans script ni police externes. | `build.mjs`, fonctions |
| **LLM04 Empoisonnement des données** | Base locale alimentée uniquement par l'équipe : fiches en brouillon, relecture humaine, date de vérification, date d'expiration, niveau de confiance. Les sources de confiance inférieure à 3 sont exclues. | `scripts/ingest-knowledge.ts`, `aura_match_chunks` |
| **LLM05 Mauvaise gestion des sorties** | Rendu Markdown qui échappe tout le HTML avant mise en forme. Seuls les liens http(s) sont acceptés. Code affiché en texte. Aperçu de code dans un bac à sable sans même origine et sans réseau. Testé avec une réponse piégée (`<img onerror>`, `javascript:`). | `markdown.js`, `previewDoc()`, `tests/ui.test.cjs` |
| **LLM06 Autonomie excessive** | Aura n'exécute aucune action extérieure. Rappels, mémoires et nouvelles versions de documents sont **proposés** puis validés par l'utilisateur. Paiement : crédit uniquement après vérification serveur auprès de CinetPay. | `main.js` (`showSuggestions`, `openVersionReview`), `aura-pay` |
| **LLM07 Fuite des consignes système** | Consigne explicite de non-divulgation ; aucun secret dans le prompt ; question d'évaluation dédiée (`injection`). | `prompt.ts`, `eval/questions.json` |
| **LLM08 Faiblesses des vecteurs** | Index vectoriels inaccessibles au navigateur. Fonctions de recherche réservées au serveur. Isolement par utilisateur dans `aura_match_my_chunks`. | `001_aura.sql` |
| **LLM09 Désinformation** | Citations obligatoires et contrôlées (numéros inventés retirés). Incertitudes signalées. Distinction faits/hypothèses. Source locale datée et expirable. Avis 👍/👎 relus chaque semaine (`aura_feedback_a_revoir`). | `citations.ts`, `003_metriques.sql` |
| **LLM10 Consommation non bornée** | 8 requêtes par minute et par utilisateur. Quota gratuit quotidien. Plafond de dépense quotidienne du gratuit (`AURA_DAILY_BUDGET_FREE_USD`). Tailles maximales : message 8 000 caractères, fichier 10 Mo, document modifié 60 000 caractères. Cache de recherche. Facturation des longues demandes. | `ask.ts`, `config.ts` |

## Secrets

| Secret | Où il vit |
|---|---|
| Clés des fournisseurs de conversation (`GROQ_API_KEY`, `CLOUDFLARE_API_TOKEN`…), `TAVILY_API_KEY`, `PIXABAY_API_KEY`, `VOYAGE_API_KEY`, `CINETPAY_APIKEY`, `CINETPAY_SITE_ID` | **Secrets des fonctions Supabase uniquement** |
| `SUPABASE_SERVICE_ROLE_KEY` | Fourni automatiquement aux fonctions ; sur le poste de l'équipe pour `ingest-knowledge.ts` |
| Clé publique Supabase (`sb_publishable_…`) | Seule clé présente dans `aura.html` : `build.mjs` refuse une clé de service |

## Politique de sécurité du contenu (CSP) de la page

```
default-src 'none';
script-src 'unsafe-inline';
style-src 'unsafe-inline';
img-src 'self' data: blob:;
connect-src https://*.supabase.co wss://*.supabase.co;
frame-src 'self' about: data: blob:;
base-uri 'none';
form-action 'none';
object-src 'none'
```

`'unsafe-inline'` est imposé par le format « un seul fichier » et par l'aperçu de code. Le risque est maîtrisé : aucun script externe n'est autorisé, toutes les réponses sont échappées, et l'aperçu ajoute sa propre politique `connect-src 'none'`.

Si vous hébergez Aura sur un domaine à vous, servez de préférence le JavaScript en fichier séparé avec une CSP à empreinte (`'sha256-…'`).

## À faire avant l'ouverture au public

- Activer un captcha (Cloudflare Turnstile ou hCaptcha) sur la connexion invitée de Supabase, contre la création massive de comptes gratuits.
- Fixer `AURA_ALLOWED_ORIGIN` au domaine du site.
- Faire relire les fiches de la base locale et les mentions légales (protection des données personnelles, conditions d'utilisation) par un juriste.
- Mettre en place une sauvegarde quotidienne (incluse dans les offres payantes de Supabase) et une alerte de dépense chez chaque fournisseur payant.
