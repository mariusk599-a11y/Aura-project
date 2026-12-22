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

## Troisième série (Gemini : « niveau élite »)

| Proposition | Suite |
|---|---|
| Calculatrice exacte | Fait : opérations, pourcentages, conversions d'unités, températures, parité fixe euro / franc CFA (1 € = 655,957 F CFA, source BCEAO). Aucun modèle, aucune approximation. |
| Détresse, idées noires | Fait : réponse immédiate avec SAMU 185 et sapeurs-pompiers 180, sans recherche ni modèle. |
| Licence obligatoire à l'import | Fait : « mon document », « document officiel public », « domaine public » ou « licence ouverte CC » ; adresse de la source facultative. Refus sinon. |
| Boutons 👍 / 👎, banc d'essai `eval/` | Déjà présents. |
| Recherche par le sens (pgvector) | Le schéma est prêt ; il faut un service de vecteurs (clé Voyage, payante) ou un serveur qui les calcule. |
| Recherche web mondiale (SearXNG), modèle 14B–32B | Demandent un serveur : en attente des caractéristiques de votre machine (mémoire, carte graphique) et d'un nom de domaine. |
| Corpus domaine public mondial | Possible ensuite, avec la règle de licence ci-dessus (Wikisource, Gutenberg, OpenStax). |

## Quatrième série (code proposé pour l'appel au modèle)

| Proposition | Suite |
|---|---|
| Recherche → extraits → modèle → validation des citations → réponse sourcée en secours | Déjà le fonctionnement d'Aura (`aura-fiches/fiches.ts`). |
| Rejeter une réponse sans citation valide | Ajouté : une réponse factuelle qui ne cite aucune source existante est remplacée par la réponse sourcée, et l'événement est noté (« reponse_non_sourcee »). |
| OpenAI (`OPENAI_API_KEY`, gpt-4o-mini) | Non retenu : service payant, contraire à l'indépendance voulue. Le modèle reste celui de votre serveur Ollama. |
| Réponse au format JSON | Non retenu : empêche l'affichage au fil de l'eau et les petits modèles ouverts le respectent mal ; les citations [n] sont vérifiées à la place. |
| Fonction sans contrôle d'accès, RPC `search_fiche_chunks` | Non retenu : la proposition n'avait ni authentification ni limite de débit, et cette RPC n'existe pas dans Aura. |

## Cinquième série (garde-fous Ollama)

| Garde-fou | État |
|---|---|
| Ollama jamais exposé directement | Guide `docs/OLLAMA-SERVEUR-SECURISE.md` (écoute sur 127.0.0.1, nginx en HTTPS avec jeton). |
| Adresse du serveur fixée côté serveur, jamais par le navigateur d'un utilisateur | Déjà le cas : seul l'administrateur l'enregistre ; les utilisateurs n'envoient qu'un identifiant de modèle du catalogue. |
| Droits avant chaque opération, téléchargement et suppression réservés à l'admin, trace d'audit | Déjà le cas (journal en ajout seul). Ajouté : liste de modèles autorisés facultative (`OLLAMA_ALLOWED_MODELS`), un seul téléchargement à la fois, confirmation explicite (nom exact du modèle) pour supprimer. |
| Protection SSRF sur chat, pull, tags et delete | Déjà le cas (`_shared/ssrf.ts`, redirections refusées). |
| Mot de passe jamais exposé | Déjà le cas : rangé dans Vault, jamais renvoyé ni journalisé. Testé : absent de la réponse même quand le flux échoue. |
| Flux NDJSON converti en SSE, délai maximal | Déjà le cas. Ajouté : taille maximale de la réponse (20 000 caractères) et arrêt de la génération quand l'utilisateur quitte. |
| Options du modèle et choix du modèle bornés côté serveur | Déjà le cas : options fixées par le serveur, modèle choisi seulement parmi ceux activés par l'admin. |
| Limites avant tout appel au modèle, générations simultanées | Ajouté : quota par utilisateur et global à la minute, et au plus 4 générations simultanées par instance (réglables). Au-delà, la réponse sourcée est donnée. |
| Modèle facultatif, erreur générique réessayable | Déjà le cas pour le modèle. Ajouté : toute erreur imprévue renvoie « Une erreur est survenue. Réessayez dans un instant. », sans détail interne. |
| Tests | Ajoutés : flux coupé, réponse trop longue, quota atteint, absence de fuite du mot de passe. Déjà présents : adresses locales et privées, IPv6, redirections, noms résolus vers une adresse interne, limites de débit, fonctionnement sans Ollama. |

Distinction entre réponse sourcée et réponse du modèle : chaque message garde en base le modèle qui l'a produit (« aucun (fiches vérifiées) » ou le nom du modèle), et une réponse sourcée affiche toujours son lien de source.

## Sixième série (adaptateur « réponse sans source »)

| Proposition | Suite |
|---|---|
| `callOllamaGenerate` / `synthesizeWithoutSources` | Non retenu tel quel : appel direct à une adresse lue dans `OLLAMA_BASE_URL`, sans la protection SSRF, sans le mot de passe rangé dans Vault, sans le catalogue de modèles choisi par l'admin ni les quotas. La fonction existe déjà par le chemin sécurisé : sans source trouvée, le modèle reçoit la question avec la mention « Aucun extrait vérifié trouvé » et doit le dire. |
| Signaler une réponse sans source | Ajouté : la réponse du modèle se termine par « Réponse rédigée sans source vérifiée : contrôlez les points importants auprès d'une source officielle. » |
