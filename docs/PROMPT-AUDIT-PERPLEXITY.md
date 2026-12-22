# Demande d'audit approfondi : projet « Aura »

> À copier tel quel dans Perplexity (ou tout autre outil d'analyse).
> Ce document ne contient aucune clé secrète, aucun mot de passe et aucune donnée personnelle.

---

## 1. Ta mission

Tu es un auditeur senior : architecte logiciel, expert sécurité (OWASP), spécialiste des assistants IA à sources vérifiables et du marché ouest-africain.

Fais un **audit complet, critique et honnête** du projet décrit ci-dessous. Le code est public, lis-le directement :

- **Code source** : https://github.com/mariusk599-a11y/Aura-project (branche `main`)
- **Application en ligne** : https://aura-v12-autoheberge-mobile.vercel.app
- **Console d'administration** : https://aura-v12-autoheberge-mobile.vercel.app/admin (accès réservé : n'essaie pas de te connecter)

Je veux savoir :
- ce qui est solide ;
- ce qui est fragile ou dangereux ;
- ce qui manque pour atteindre mon objectif ;
- dans quel ordre corriger.

Appuie chaque constat sur un fichier, une ligne, une table ou une source publique. Ne te contente pas de généralités.

---

## 2. Le projet et son objectif

**Aura** est un assistant conversationnel francophone conçu en Côte d'Ivoire, ouvert à tous. Il doit :

1. répondre **exactement à la question**, de façon proportionnée (court pour une question simple, détaillé pour une démarche), sans digression ni texte sur lui-même ;
2. **citer ses sources** avec un lien vérifiable, et ne **jamais inventer** un fait, un chiffre, un organisme ou un tarif ;
3. pour une démarche administrative, donner **les étapes**, puis **la source officielle**, puis **comment vérifier et utiliser le site officiel** ;
4. donner les **actualités du monde entier**, en signalant si elles sont **confirmées par plusieurs médias** ;
5. rester **indépendant** : pas de dépendance obligatoire à une entreprise d'IA payante ; les modèles d'IA ouverts doivent tourner sur un serveur appartenant à l'administrateur ;
6. être géré entièrement depuis une **console d'administration** : sources, modèles d'IA, documents, réglages, utilisateurs, paiements. Les utilisateurs ne voient jamais les détails techniques.

L'ambition affichée : un assistant de très haut niveau, au service des francophones, qui évite les erreurs connues des grands assistants (hallucinations, sources absentes, réponses hors sujet).

---

## 3. Architecture technique

| Couche | Technologie | Détail |
|---|---|---|
| Application web | JavaScript, HTML et CSS sans framework, construits en un seul fichier HTML par esbuild (`build.mjs`) | Mobile d'abord ; `web/src/` |
| Console admin | Page séparée (`web/admin/`) | Supabase Auth ; rôle `admin` vérifié côté serveur |
| Hébergement du site | Vercel | Relié à GitHub (déploiement automatique à chaque envoi sur `main`) ; en-têtes de sécurité, CSP, COOP/COEP dans `vercel.json` |
| Base de données | Supabase Postgres (région eu-west-3) | pgvector, unaccent, pg_trgm, recherche plein texte française, pg_cron, pg_net |
| Serveur applicatif | Supabase Edge Functions (Deno) | 6 fonctions, détaillées plus bas |
| Authentification | Supabase Auth | Connexion invitée (anonyme) activée ; e-mail pour les comptes |
| IA (optionnelle) | Serveur Ollama de l'administrateur | Pas encore branché ; seuls des modèles ouverts sont prévus |
| IA dans le navigateur | transformers.js et Qwen 2.5 (ONNX), réservée aux administrateurs | Moteur ONNX servi par le site (`dist/ia/`) |

### Fonctions serveur (`supabase/functions/`)

- **`aura-fiches`** : la fonction de réponse actuellement utilisée par tous. Elle répond à partir :
  - des fiches vérifiées ;
  - de la bibliothèque ;
  - de Wikipédia en direct ;
  - des actualités ;
  - d'outils intégrés (budget, lettre, fiche de cours, panne, résumé, page web).

  Elle comporte aussi un mode « santé » (explication et conduite à tenir, SAMU 185) et un mode « modèle choisi » qui envoie les sources au serveur Ollama, avec un contrôle de fidélité.
- **`aura-ask`** : ancienne voie prévue pour l'API Anthropic. Inactive (aucune clé configurée) : elle renvoie 503 et l'application bascule sur `aura-fiches`.
- **`aura-admin`** : toutes les actions de la console. Le rôle est vérifié côté serveur, chaque action est journalisée et les entrées sont validées par Zod.
- **`aura-veille`** : relève les fils RSS et Atom, puis regroupe les articles qui parlent du même sujet (similarité trigramme, ±2 jours, comptage par média distinct).
- **`aura-ingest`** : import de fichiers par les utilisateurs (PDF, Word, texte).
- **`aura-pay`** : paiements Mobile Money (CinetPay), non configurés à ce jour.

### Base de données (`supabase/migrations/001` à `014`)

- **Tables principales** : profiles, conversations, messages, message_sources, projects, documents et versions, files et file_chunks, memories, reminders, credit_ledger, plans, payments, knowledge_sources, knowledge_chunks, news_feeds, news_items, library_queue, ai_models, app_settings, admin_log, safety_events.
- **Sécurité des lignes (RLS)** activée partout.
- Les fonctions sensibles sont en `SECURITY DEFINER`, avec droits accordés au seul rôle `service_role`.
- Les utilisateurs ne lisent que 4 réglages publics : banner, maintenance, free_per_day, local_ai.
- La liste publique des modèles passe par `aura_models_public()`, qui n'expose que le nom affiché et la description.
- **Tâches planifiées (pg_cron)** :
  - `aura-veille` toutes les 30 minutes (appelle la fonction avec la clé publique « anon ») ;
  - `aura-bibliotheque` chaque minute (4 articles Wikipédia par minute).

---

## 4. Ce qui a été réalisé (état au 22/12/2026)

### Contenu de la base
| Élément | Quantité |
|---|---|
| Fiches publiées | 105, dont 103 articles complets de la bibliothèque libre (Wikipédia, CC BY-SA) et 2 fiches vérifiées écrites à la main |
| Passages indexés | 4 156 |
| Fils d'actualité actifs | 22 |
| Articles d'actualité relevés | 640, conservés 30 jours |
| Modèles d'IA au catalogue | 0 (serveur Ollama non branché) |
| Comptes | 40, majoritairement des invités de test, dont 1 administrateur |
| Taille de la base | 33 Mo, offre gratuite |

**Les 2 fiches vérifiées écrites à la main :**
- « Portails officiels des démarches en Côte d'Ivoire » ;
- « Obtenir un passeport ivoirien », issue des pages officielles de la SNEDAI (snedai.com) et de monpasseport.ci.

**Les 103 articles de la bibliothèque libre couvrent :**
- santé : paludisme, VIH, tuberculose, drépanocytose, choléra, dengue… ;
- économie : franc CFA, BCEAO, UEMOA, CEDEAO, OHADA, Mobile Money… ;
- droit du travail, fiscalité ;
- agriculture : cacao, anacarde, café, hévéa… ;
- villes, histoire et culture de la Côte d'Ivoire ;
- sciences, histoire mondiale ;
- informatique : Python, JavaScript, SQL, IA, cybersécurité….

**Les 22 fils d'actualité :**
- AIP (agence officielle ivoirienne), RFI, Jeune Afrique, Le Monde (4 fils), France 24, BBC Afrique, BBC World, franceinfo, Le Figaro, Euronews, TV5Monde ;
- The Guardian, New York Times, NPR, Al Jazeera, OMS, ScienceDaily, Nature.

### Logique de réponse actuelle (sans modèle d'IA)
- **Salutation** : une salutation courte, sans source ni présentation.
- **« Comment… » sur une démarche ayant une fiche** : les étapes, puis les pièces à fournir, puis la source officielle avec son lien, puis comment vérifier sur le site.
- **Question précise** (« quelles pièces… ») : uniquement la partie demandée, puis la source.
- **Définition** (« qu'est-ce que », « qui est ») : le résumé de l'article Wikipédia dont le titre correspond au sujet, puis la source.
- **Actualité** : les 3 articles les plus pertinents, avec un niveau de vérification :
  - ✅ recoupée par plusieurs médias ;
  - 🏛️ source officielle ;
  - ⚠️ source unique.
- **Santé** : explication sourcée du symptôme, puis la conduite à tenir avec les signes d'urgence (SAMU 185, pompiers 180), puis un lien vers les numéros officiels. Jamais de diagnostic.
- **Aucune source fiable** : « Je n'ai pas trouvé d'information fiable… Pouvez-vous la préciser ? »
- **Recherche** :
  - plein texte avec mots entiers (« mal » ne correspond pas à « Mali ») ;
  - les mots généraux sont ignorés (aide, moi…) ;
  - un passage de la bibliothèque doit contenir au moins 2 mots de la question.

### Avec un modèle d'IA (quand le serveur Ollama sera branché)
- Le modèle reçoit uniquement les extraits numérotés. Les consignes exigent de citer [n] et de ne rien inventer.
- Après la réponse, un **contrôle de fidélité** signale « ⚠️ À vérifier » tout nom propre, organisme ou chiffre absent des sources. Il a été testé avec un vrai modèle Qwen 2.5 de 3 milliards de paramètres, qui avait inventé un organisme et un tarif.
- Les numéros de source inventés sont retirés.
- Si le serveur ne répond pas, Aura donne la réponse sourcée sans modèle.

### Console d'administration (rubriques)
- **Tableau de bord** : état du service, coûts, qualité.
- **Base de connaissances** : fiches (création, vérification, publication, expiration) et **import de documents** PDF, Word ou texte, transformés en fiches brouillon ou publiées.
- **Veille** : sources RSS, fiabilité, relevé manuel.
- **Modèles d'IA** :
  - adresse et mot de passe du serveur Ollama (jamais réaffichés) ;
  - téléchargement de modèles par tranches avec reprise ;
  - nom affiché, description, activation, ordre, suppression.
  - Plusieurs modèles peuvent être actifs en même temps ; l'utilisateur les choisit à côté de la conversation (nom seulement).
- **Offres** (prix en FCFA), **Réglages**, **Utilisateurs** (rôles, crédits), **Paiements**, **Avis à revoir**, **Sécurité**, **Journal** des actions.

### Tests
| Suite | Résultat |
|---|---|
| Serveur (Deno) | 36 tests réussis |
| Navigateur (Playwright) | 22 tests réussis |
| Règles de l'IA locale | 8 vérifications réussies |
| Base (`tests/db.test.mjs`) | 29 tests au dernier passage |

Des vérifications en ligne ont été faites à chaque mise en production. Nous sommes en version 12 de `aura-fiches` et version 5 de `aura-admin`.

---

## 5. Limites et risques que je connais déjà (à confirmer ou compléter)

1. **Pas de recherche web générale** comme Perplexity. Les sources se limitent aux fiches, à la bibliothèque, à Wikipédia et aux fils RSS. Piste envisagée : SearXNG auto-hébergé.
2. **Sans modèle d'IA**, les réponses sont des extraits assemblés, pas une rédaction raisonnée.
3. **Seulement 2 fiches vérifiées** de démarches. Les autres démarches (CNI, acte de naissance, permis, entreprise, CNPS…) ne sont pas encore couvertes.
4. **Wikipédia comme source principale** : fiabilité variable, licence CC BY-SA (attribution et partage à l'identique à respecter).
5. **Déploiement des fonctions** : le code est regroupé par esbuild, puis recopié manuellement dans l'outil de déploiement Supabase. Le risque d'écart entre le dépôt GitHub et la production est donc réel. Il faudrait un déploiement automatisé (Supabase CLI et GitHub Actions).
6. **La tâche planifiée `aura-veille`** appelle la fonction avec la clé publique « anon ». Toute personne peut donc déclencher un relevé (limité à 1 toutes les 10 minutes sauf `?force=1`). À évaluer.
7. **Le mot de passe du serveur Ollama** est stocké dans `app_settings` (lisible uniquement par le serveur, jamais renvoyé à la console). Faut-il plutôt utiliser un coffre (Supabase Vault) ?
8. **Connexion invitée activée** : risque d'abus (création massive de comptes). Une limite de débit existe : 12 questions par minute et par compte.
9. **Comptes et conversations de test** créés pendant le développement, encore présents dans la base.
10. **Contrôle de fidélité heuristique** (majuscules et chiffres) : faux positifs et faux négatifs possibles.
11. **Mode santé** : messages de prudence génériques. À valider par un professionnel de santé.
12. **Génération d'images** : non réalisée ; il faut un serveur avec carte graphique (modèles FLUX ou Stable Diffusion).

---

## 6. Ce que j'attends de ton audit

Réponds en français, dans cet ordre :

1. **Résumé exécutif** (10 lignes) : niveau de maturité, 3 forces, 3 risques majeurs.
2. **Sécurité (OWASP Top 10 et OWASP LLM Top 10)** :
   - RLS et droits SQL ;
   - fonctions `SECURITY DEFINER` ;
   - authentification invitée ;
   - CSP et en-têtes ;
   - injection de contenu web dans les réponses (injection de prompt indirecte) ;
   - stockage des secrets ;
   - journalisation ;
   - abus et limites de débit.
3. **Fiabilité et vérité des réponses** :
   - la logique de `aura-fiches` évite-t-elle vraiment les hallucinations et les réponses hors sujet ?
   - teste mentalement 20 questions variées (démarches, santé, actualité, définitions, calculs, questions pièges ou malveillantes) et dis où Aura échouerait.
4. **Qualité du code et architecture** :
   - organisation ;
   - dette technique ;
   - processus de déploiement ;
   - couverture de tests ;
   - observabilité.
5. **Conformité** :
   - licences (Wikipédia CC BY-SA, contenus des médias RSS) ;
   - données personnelles (loi ivoirienne n° 2013-450, RGPD si utilisateurs européens) ;
   - santé ;
   - paiements.
6. **Indépendance et coûts** : stratégie Ollama et modèles ouverts, matériel nécessaire, coûts réalistes en FCFA, alternatives (OpenRouter, Groq, serveurs GPU loués), compromis.
7. **Comparaison** avec Perplexity, ChatGPT, Gemini et Claude sur les sources, la vérification, la langue, l'Afrique de l'Ouest. Où Aura peut réellement se différencier ?
8. **Feuille de route priorisée** : liste numérotée des corrections et améliorations, avec pour chacune l'impact, l'effort (faible, moyen, fort) et le fichier ou la table concernés.

Sois exigeant : je préfère connaître les vrais problèmes maintenant.
