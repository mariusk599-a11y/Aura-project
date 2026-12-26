# Aura — architecture technique

Aura est un assistant **utile, vérifiable et sécurisé** : il répond simplement, cite ses sources, rédige des documents professionnels et aide à créer du code. Il est ancré en Côte d'Ivoire : démarches, droit du travail, OHADA, FCFA et Mobile Money. Aura ne promet pas l'infaillibilité. Il signale ses incertitudes, distingue faits et hypothèses, et laisse l'utilisateur vérifier chaque source.

## 1. Parcours d'une question

```
Navigateur (aura.html, une seule page)
  │  POST /functions/v1/aura-fiches  (jeton Supabase : invité ou compte e-mail)
  ▼
Edge Function aura-fiches (Deno)
  1. Authentification · validation (zod) · limites du jour (gratuit ou Premium) · protection anti-abus
  2. Intention : calcul, détresse, image, production, conversation, question de savoir
  3. Recherche : fiches officielles vérifiées, bibliothèque (vecteurs bge-m3 + plein texte),
     fichiers de la personne, liens fournis, et web (Tavily) seulement pour l'actualité
  4. Rédaction en flux continu par le premier fournisseur gratuit disponible
     (Groq, puis Cerebras, SambaNova, NVIDIA, OpenRouter, Hugging Face, Cloudflare, Mistral, Gemini)
  5. Sources affichées, enregistrement, proposition de souvenir avec consentement
  ▼
Flux SSE : state → sources → delta… → done (ou error)
  ▼
Navigateur : texte en direct, sources cliquables, lecture vocale, propositions soumises à confirmation
```

**Budget de latence visé (4G)** :

| Étape | Durée visée |
|---|---|
| Routage | ~0,4 s |
| Recherche (en parallèle) | 0,6 à 1,2 s |
| Premier mot de la réponse | < 2,5 s après l'envoi |

Le halo réagit dès l'envoi, ce qui supprime la sensation d'attente.

**Aura Core** (`_shared/noyau.ts`) prépare et contrôle les demandes composées : voir `docs/FEUILLE_DE_ROUTE.md`, partie 2.

## 2. Composants

| Élément | Rôle | Fichiers |
|---|---|---|
| Interface | Une seule page HTML autonome, mobile d'abord, sombre OLED par défaut, sans dépendance externe | `web/src/*`, `build.mjs` → `dist/aura.html` |
| Moteur d'énergie | Valeur 0 → 1 calculée à partir de l'état (analyse, écoute, recherche, réflexion, écriture, parole) et d'impulsions (défilement, frappe, clic, volume du micro, mots prononcés). Rendu canvas en demi-résolution, pause en arrière-plan, statique si « mouvement réduit » | `web/src/aura-engine.js` |
| Voix | Dictée Web Speech `fr-FR` avec mesure du volume du micro ; lecture à voix haute par phrases | `web/src/voice.js` |
| Atelier | Documents et code **versionnés** : historique, comparaison ligne à ligne, restauration. « Demander à Aura de modifier » : Aura reçoit la version actuelle, propose une version complète, et l'utilisateur compare avant d'enregistrer | `web/src/main.js`, `web/src/diff.js` |
| Aperçu de code | `iframe` en bac à sable sans même origine. Une politique de sécurité dédiée coupe tout accès réseau : pas d'accès aux données ni à la page | `previewDoc()` dans `main.js` |
| Mode hors ligne | Si le serveur n'est pas configuré ou injoignable, des outils locaux restent disponibles : budget, lettre, fiche de cours, panne, résumé, typographie, démarches, page web. Ce mode est clairement signalé comme sans IA | `web/src/demo.js`, `LocalBackend` |
| API | `aura-fiches` (questions), `aura-ingest` (fichiers), `aura-media` (transcription), `aura-document` (documents traduits, corrigés, résumés), `aura-production` (vidéos), `aura-pay` et `aura-abonnement` (Premium) | `supabase/functions/` |
| Données | Postgres + pgvector + RLS ; stockage privé `aura-files` | `supabase/migrations/` |
| Qualité | Vues de suivi quotidien, jeu d'évaluation de 20 questions | `003_metriques.sql`, `eval/` |

## 3. Décisions et raisons

1. **Parcours piloté par le code** (pas d'agent autonome) : prévisible, coût borné, chaque étape testable.
2. **Fournisseurs gratuits interchangeables** : si l'un est saturé ou en panne, le suivant répond. Aucun ne voit l'identité de la personne.
3. **Indépendance** : chaque fournisseur peut être remplacé sans changer l'application ; un serveur de modèles ouverts (Ollama) peut aussi être branché depuis la console.
4. **Recherche hybride locale** (vecteurs multilingues 1024 dimensions + plein texte français sans accents) : « demarche cni » trouve « démarche CNI ». Une source locale n'est utilisée que si elle est **publiée, relue, non expirée et de confiance ≥ 3**.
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

## Créations et documents (sur l'appareil)

- **Créer** (`web/src/creer/`) : fichiers de code nommés et ZIP, contrôle réel de JSON, CSV et XML, objets 3D (STL, OBJ), musique (WAV, MIDI), Word, PDF, Excel.
- **Lire** (`web/src/document/lire.js`) : PDF, Word, Excel, PowerPoint, OpenDocument, EPUB, HTML, RTF, CSV, texte, sous-titres. Les photos et PDF scannés passent par Tesseract (`web/document/worker.js`), servi par le site.
- **Traduire, corriger, résumer** : fonction `aura-document`, passages numérotés. Un passage manquant est redemandé, puis signalé ; un nombre changé est signalé. Rien n'est enregistré. Limites : type `document` de `_shared/premium.ts`.
- **Convertir** (`web/src/document/exporter.js`) : texte, titres, listes et tableaux sont gardés, pas les images ni la mise en page exacte.
- **Modèles à jour** (`_shared/modeles.ts`) : avant de rédiger un document courant, Aura consulte un modèle d'un organisme reconnu. La recherche ne contient que le type, le pays et l'année ; résultat gardé 30 jours.

## Mémoire, réponses longues, partage et « Gagner de l'argent »

- **Souvenir des conversations** (`_shared/memoire.ts`) : à chaque question, un court rappel des échanges récents de la même personne ; si elle parle d'hier, d'un jour précis ou d'un sujet passé, les extraits correspondants. Toujours filtré sur son propre identifiant. Arrêt : menu Mémoire (`user_metadata.rappel = false`, sans migration). Les sujets intimes ne sont jamais rappelés spontanément.
- **Réponses déjà faites** (`_shared/reponses_gardees.ts`) : gardées et redonnées à l'administrateur seulement ; chaque autre compte reçoit une réponse neuve. Les pages publiques trouvées par la recherche restent, elles, en réserve commune.
- **Réponse coupée par la limite de longueur** (`_shared/suite.ts`) : reprise automatiquement, deux fois au plus.
- **Copier et partager** (`web/src/partage.js`) : réponse, question et réponse, passages cochés ou conversation entière ; copie avec mise en forme et trois méthodes successives.
- **Gagner de l'argent** (`web/src/argent.js`) : six étapes, calculs et données sur l'appareil, aucun appel d'IA sans action de la personne.
- Contrôles : `tests/partage-argent.test.cjs`, `supabase/functions/tests/memoire_test.ts`, `fiches_test.ts`.

## Mémoire du sujet (26 décembre 2026)

Quand une demande parle des affaires de la personne (« ma boutique de riz »), `dejaFixe` (`_shared/memoire.ts`) reprend dans ses autres conversations ce qu'elle a déjà fixé sur ce sujet : budget, lieu, choix. Le plus récent passe d'abord, six éléments au plus. Cela accompagne aussi les réponses tirées de sources ou d'internet. Jamais pour une question générale, la santé, un sujet intime, ni si la personne a arrêté le souvenir de ses conversations. Rien n'est recopié ailleurs : une conversation effacée est oubliée.

Projets : le nom, le but et les « Consignes pour Aura » du projet ouvert sont transmis à chaque réponse (`consigneProjet`), et ce qui est fixé dans ses autres conversations compte toujours. Une réponse donnée dans un projet n'est jamais gardée pour d'autres personnes.
