# Aura — architecture technique

Aura est un assistant **utile, vérifiable et sécurisé** : il répond simplement, cite ses sources, rédige des documents professionnels et aide à créer du code. Il est ancré en Côte d'Ivoire : démarches, droit du travail, OHADA, FCFA et Mobile Money. Aura ne promet pas l'infaillibilité. Il signale ses incertitudes, distingue faits et hypothèses, et laisse l'utilisateur vérifier chaque source.

## 1. Parcours d'une question

```
Navigateur (aura.html, 92 Ko compressés)
  │  POST /functions/v1/aura-ask  (jeton Supabase : invité ou compte e-mail)
  ▼
Edge Function aura-ask (Deno)
  1. Authentification · validation (zod) · limite 8 req/min · solde (gratuit + crédits) · plafond du gratuit
  2. Routage d'intention ── Claude Haiku 5.5, sortie structurée (≈ 0,0001 $)
        repli heuristique local si indisponible
        → intention, besoin web / base locale / fichiers, requête de recherche, rappel ou mémoire à proposer
  3. Recherche en parallèle
        ├─ Web : Brave (ou Tavily), cache 6 h (actualité) / 7 jours
        ├─ Base locale vérifiée : pgvector + plein texte français, fusion RRF, sources publiées et non expirées
        └─ Fichiers privés de l'utilisateur : même recherche hybride, filtrée sur son identifiant
     → nettoyage, détection d'injection, numérotation [1]…[10]
  4. Synthèse en flux continu ── Claude Opus 5.5 (AURA_MODEL), consignes système mises en cache,
        effort low / medium selon l'intention, repli serveur automatique en cas de refus (fallbacks "default")
  5. Contrôle des citations (numéros inexistants retirés), enregistrement, coût réel, débit des crédits
  ▼
Flux SSE : state → route → sources → delta… → done (ou error)
  ▼
Navigateur : texte en direct, pastilles [n] reliées aux sources, halo « aura » piloté par l'état,
lecture vocale fr-FR, propositions (rappel, mémoire) soumises à confirmation
```

**Budget de latence visé (4G)** :

| Étape | Durée visée |
|---|---|
| Routage | ~0,4 s |
| Recherche (en parallèle) | 0,6 à 1,2 s |
| Premier mot de la réponse | < 2,5 s après l'envoi |

Le halo réagit dès l'envoi, ce qui supprime la sensation d'attente.

## 2. Composants

| Élément | Rôle | Fichiers |
|---|---|---|
| Interface | Une seule page HTML autonome, mobile d'abord, sombre OLED par défaut, sans dépendance externe | `web/src/*`, `build.mjs` → `dist/aura.html` |
| Moteur d'énergie | Valeur 0 → 1 calculée à partir de l'état (analyse, écoute, recherche, réflexion, écriture, parole) et d'impulsions (défilement, frappe, clic, volume du micro, mots prononcés). Rendu canvas en demi-résolution, pause en arrière-plan, statique si « mouvement réduit » | `web/src/aura-engine.js` |
| Voix | Dictée Web Speech `fr-FR` avec mesure du volume du micro ; lecture à voix haute par phrases | `web/src/voice.js` |
| Atelier | Documents et code **versionnés** : historique, comparaison ligne à ligne, restauration. « Demander à Aura de modifier » : Aura reçoit la version actuelle, propose une version complète, et l'utilisateur compare avant d'enregistrer | `web/src/main.js`, `web/src/diff.js` |
| Aperçu de code | `iframe` en bac à sable sans même origine. Une politique de sécurité dédiée coupe tout accès réseau : pas d'accès aux données ni à la page | `previewDoc()` dans `main.js` |
| Mode hors ligne | Si le serveur n'est pas configuré ou injoignable, des outils locaux restent disponibles : budget, lettre, fiche de cours, panne, résumé, typographie, démarches, page web. Ce mode est clairement signalé comme sans IA | `web/src/demo.js`, `LocalBackend` |
| API | `aura-ask` (questions), `aura-ingest` (fichiers), `aura-pay` (Mobile Money via CinetPay) | `supabase/functions/` |
| Données | Postgres + pgvector + RLS ; stockage privé `aura-files` | `supabase/migrations/` |
| Qualité | Vues de suivi quotidien, jeu d'évaluation de 20 questions | `003_metriques.sql`, `eval/` |

## 3. Décisions et raisons

1. **Synthèse par l'API Messages, routage et recherche pilotés par le code** (pas d'agent autonome). Le parcours est prévisible, le coût borné et chaque étape testable. Un agent n'apporterait rien ici, sauf du risque et de la latence.
2. **Opus 5.5 par défaut, modèle configurable** (`AURA_MODEL`). Sonnet 5.5 divise le coût par deux environ (voir `COUTS-MONETISATION.md`) ; le choix revient à l'exploitant. `AURA_FREE_MODEL` permet un modèle moins coûteux pour les seules questions gratuites. Par défaut, tout le monde a Opus 5.5.
3. **Repli serveur activé** (`betas: ["server-side-fallback-2026-07-01"]`, `fallbacks: "default"`) : si le modèle principal décline une demande légitime, un modèle de secours répond. L'interface l'indique.
4. **Recherche hybride locale** (vecteurs Voyage multilingues 1024 dimensions + plein texte français sans accents) : « demarche cni » trouve « démarche CNI ». Une source locale n'est utilisée que si elle est **publiée, relue, non expirée et de confiance ≥ 3**.
5. **Grand livre de crédits** : le solde est toujours la somme des mouvements. Le débit est atomique, idempotent, et n'a lieu qu'**après** une réponse réussie.
6. **Navigateur en lecture seule sur les données sensibles** : messages, crédits, paiements et fichiers sont écrits par le serveur. L'utilisateur gère librement ses projets, documents, mémoires et rappels, protégés par RLS.
7. **Une seule page HTML** : elle se charge vite en 3G, s'héberge n'importe où, fonctionne hors ligne, et offre une surface d'attaque minimale (aucun script tiers).

## 4. Feuille de route (vos 5 étapes)

| Étape | Contenu | État dans cette livraison |
|---|---|---|
| 1. MVP | Discussion, rédaction, gestion de fichiers, réponses sourcées | **Livré** : discussion en continu, 11 modes Travailleurs, import PDF, Word et texte, citations contrôlées |
| 2. Base documentaire privée | Recherche sémantique et contrôle d'accès | **Livré** : fichiers privés vectorisés, RLS, stockage privé par dossier utilisateur, outil d'alimentation de la base locale vérifiée |
| 3. Espace de développement | Aperçu des modifications, tests, exécution isolée | **Partiel** : projets, versions, comparaison, aperçu HTML/JS isolé sans réseau. **À venir** : exécution d'autres langages (Python, Node) dans un bac à sable serveur, sans réseau, avec limites de processeur, mémoire et durée, et tests automatiques |
| 4. Proactivité et multimodal | Avec consentement, désactivable | **Partiel** : rappels et mémoire proposés, jamais créés sans accord, désactivés par défaut ; voix. **À venir** : lecture d'images (photo d'un devis ou d'un formulaire), notifications push |
| 5. Évaluation continue | Précision, citations, sécurité, coûts, satisfaction | **Livré** : vues `aura_quality_daily`, `aura_safety_daily`, `aura_feedback_a_revoir`, et `eval/run.mjs` (20 questions types) |

## 5. Modèle de données (résumé)

| Domaine | Tables | Accès navigateur |
|---|---|---|
| Comptes | `profiles` (consentements : mémoire, proactivité, fichiers, voix) | Lecture et modification de son profil (jamais du rôle) |
| Espace de travail | `projects`, `conversations`, `documents`, `document_versions` | Ses lignes uniquement ; versions en ajout seul |
| Échanges | `messages`, `message_sources`, `feedback` | Lecture de ses messages ; avis sur ses réponses |
| Connaissances | `knowledge_sources` (éditeur, URL, confiance, relue le, valable jusqu'au, statut), `knowledge_chunks` (vecteur + plein texte) | Liste des sources publiées ; passages réservés au serveur |
| Fichiers | `files`, `file_chunks`, compartiment `aura-files` | Ses fichiers ; dépôt dans son seul dossier |
| Mémoire, rappels | `memories`, `reminders` | Ses lignes uniquement |
| Monétisation | `plans`, `credit_ledger`, `daily_usage`, `payments`, `subscriptions` | Lecture seule de ses lignes |
| Exploitation | `search_cache`, `rate_events`, `safety_events`, vues qualité | Aucun |

Fonctions serveur (clé de service uniquement) : `aura_match_chunks`, `aura_match_my_chunks`, `aura_balance`, `aura_charge`, `aura_confirm_payment`, `aura_rate_ok`, `aura_spent_today`.

Fonction utilisateur : `aura_delete_my_data` (droit à l'effacement).
