# Aura

Assistant francophone **utile, vérifiable et sécurisé**, conçu en Côte d'Ivoire. Il :

- répond clairement en citant ses sources (web, base locale vérifiée, vos fichiers) ;
- rédige des documents professionnels ;
- aide à créer du code, avec historique des versions et aperçu isolé ;
- fonctionne à la voix en français et sur mobile en 3G ou 4G ;
- se paie en crédits via Mobile Money.

| Document | Contenu |
|---|---|
| `docs/ARCHITECTURE.md` | Parcours d'une question, composants, décisions, feuille de route, modèle de données |
| `docs/SECURITE.md` | Mesures face au Top 10 OWASP des applications LLM (2025) |
| `docs/COUTS-MONETISATION.md` | Coût par réponse en FCFA, offres, scénarios, seuil de rentabilité |
| `docs/LANCEMENT-30-JOURS.md` | Plan d'action jour par jour |

## Contenu

```
dist/aura.html                    application complète en un seul fichier (mode hors ligne tant qu'elle n'est pas configurée)
web/src/                          sources de l'interface (moteur d'énergie, voix, atelier, rendu sûr, données)
supabase/migrations/              001 modèle de données + RLS · 002 stockage privé · 003 tableau de bord qualité
supabase/functions/aura-ask       questions → routage → recherche → réponse citée en continu → crédits
supabase/functions/aura-ingest    import de fichiers privés (PDF, Word, texte) → passages vectorisés
supabase/functions/aura-pay       achat de crédits Mobile Money (CinetPay), crédit après vérification serveur
supabase/functions/tests/         tests du serveur (Claude, recherche et base simulés)
scripts/ingest-knowledge.ts       alimentation de la base locale vérifiée depuis knowledge/*.md
eval/                             20 questions types et script d'évaluation sur le serveur déployé
tests/                            tests de la base (Postgres réel en mémoire) et de l'interface (Chromium)
```

## Aura sans IA (fonction `aura-fiches`)

Tant que la clé `ANTHROPIC_API_KEY` n'est pas posée, l'application bascule automatiquement sur ce mode, sans aucun coût :
- les questions sont cherchées dans les **fiches vérifiées publiées**, et la réponse reprend les phrases pertinentes avec leur source [n] ;
- s'il n'y a pas de fiche, Aura le dit honnêtement et oriente vers les portails officiels, sans rien inventer ;
- le budget, les lettres, les fiches de cours, les pannes, les résumés et les pages web passent par les outils intégrés ;
- aucun crédit n'est décompté.

Dès que la clé est ajoutée, l'IA reprend la main, sans redéploiement.

## IA sur l'appareil (indépendante, sans clé)

Dans Réglages → « IA sur votre appareil », l'utilisateur télécharge une seule fois un modèle ouvert :
- **Qwen 2.5 léger**, environ 400 Mo ;
- **Qwen 2.5 standard**, environ 1 Go.

Le modèle tourne ensuite dans son navigateur (carte graphique via WebGPU, sinon processeur), même hors connexion. Il :
- reformule les réponses **uniquement à partir des sources citées** ;
- rédige les lettres et corrige les textes ;
- ne répond jamais de mémoire à une question de fait.

Le moteur ONNX est servi par le site (`dist/ia/`). Voir `docs/INDEPENDANCE.md`.

## Encyclopédie et actualités vérifiées

- **Encyclopédie** : Wikipédia, en français ou en anglais selon la question, est citée dans les réponses.
- **Veille d'actualités** : la fonction `aura-veille`, lancée par pg_cron toutes les 30 minutes, relève les fils RSS de l'AIP, de RFI Afrique, de Jeune Afrique et du Monde Afrique.
- **Recoupement** : un même sujet publié par au moins 2 médias est marqué « recoupé ».
- **Gestion des sources** : rubrique « Veille » de la console.
- **Suite du projet** : voir `docs/FEUILLE-DE-ROUTE-SAVOIR.md`.

## Console d'administration (`dist/admin.html`)

Toutes les mises à jour se font ici, jamais dans l'application. La console est accessible sur ordinateur et sur mobile, avec un compte e-mail administrateur.

| Section | Contenu |
|---|---|
| Tableau de bord | État des clés, connexion invitée, dépense IA du jour, ventes du mois, qualité sur 14 jours |
| Base de connaissances | Création, relecture et publication des fiches vérifiées (indexées automatiquement) |
| Offres | Prix en FCFA, crédits, validité, visibilité |
| Réglages | Quota gratuit, plafond de dépense, modèle (Opus 5.5 ou Sonnet 5.5), recherche web, bandeau, maintenance. Appliqués dans la minute |
| Utilisateurs | Recherche, ajout ou retrait de crédits, rôles (administrateur, éditeur de fiches) |
| Paiements, avis à revoir, sécurité, journal | Suivi et traçabilité de chaque action d'administration |

Premier administrateur : créez le compte dans la console, confirmez l'e-mail, reconnectez-vous, puis choisissez « Devenir administrateur ». Ce bouton ne fonctionne qu'une fois, tant qu'aucun administrateur n'existe.

## Mise en service

Prérequis : Node 20+, Deno 2, Supabase CLI, un projet Supabase et les clés de service.

1. **Projet Supabase.**
   - Créez le projet, puis appliquez les migrations dans l'ordre : `supabase db push`, ou collez `001` à `009` dans l'éditeur SQL (dans `007`, remplacez `<PROJET>` et `<CLE_ANON_JWT>`).
   - Dans Authentication, activez **Anonymous sign-ins** et un **captcha**, puis renseignez l'**URL du site**.
2. **Secrets**, sur votre poste (jamais dans le code) :
   ```bash
   supabase secrets set ANTHROPIC_API_KEY=… BRAVE_API_KEY=… VOYAGE_API_KEY=… \
     AURA_ALLOWED_ORIGIN=https://votre-domaine AURA_FREE_PER_DAY=2 AURA_DAILY_BUDGET_FREE_USD=8
   # facultatif : AURA_MODEL (claude-opus-5-5 par défaut), AURA_FREE_MODEL, TAVILY_API_KEY + AURA_SEARCH=tavily
   # paiement :  CINETPAY_APIKEY=… CINETPAY_SITE_ID=… AURA_SITE_URL=https://votre-domaine
   ```
3. **Fonctions** :
   ```bash
   supabase functions deploy aura-ask
   supabase functions deploy aura-ingest
   supabase functions deploy aura-admin
   supabase functions deploy aura-fiches                # Aura sans IA (aucun secret requis)
   supabase functions deploy aura-veille                # veille d'actualités (puis migration 007 pour la planifier)
   supabase functions deploy aura-pay --no-verify-jwt   # reçoit les notifications de CinetPay
   ```
4. **Interface**, avec la clé **publique** uniquement (`sb_publishable_…`) :
   ```bash
   npm install
   AURA_SUPABASE_URL=https://xxxx.supabase.co AURA_SUPABASE_KEY=sb_publishable_… npm run build
   ```
   Hébergez `dist/aura.html` sur n'importe quel hébergeur statique. Vous pouvez aussi modifier directement la ligne `window.AURA_CONFIG` du fichier déjà construit.
5. **Base locale.**
   - Rédigez des fiches dans `knowledge/` en suivant `_MODELE.md`, puis lancez :
     ```bash
     deno run -A scripts/ingest-knowledge.ts
     ```
     Les fiches entrent en brouillon.
   - Après relecture, publiez avec `--publier`.
6. **Évaluation** : `AURA_SUPABASE_URL=… AURA_SUPABASE_KEY=… npm run eval`. Les questions consomment des crédits : utilisez un projet de test.

## Tests

| Commande | Ce qui est vérifié |
|---|---|
| `npm run test:db` | 29 vérifications sur un vrai Postgres avec pgvector : RLS, crédits atomiques et idempotents, paiements, recherche hybride, isolement des fichiers, versions, effacement, tableau qualité |
| `npm run test:serveur` | 31 tests du serveur (dont Aura sans IA, encyclopédie, actualités, veille) : routage et repli, citations contrôlées, injection repérée, refus et surcharge sans facturation, crédits, plafond du gratuit, extraction PDF et Word |
| `npm run test:ia` | Règles de l'IA locale : quand elle intervient, ce qu'elle reçoit, citations inventées retirées |
| `npm run test:ui` | 22 tests dans Chromium à 360 px : hors ligne et connecté (Supabase simulé), énergie de l'aura, citations, aperçu isolé sans réseau, atelier v1 → v2, import, crédits, XSS, contraste, clavier, mouvement réduit |

Les captures d'écran produites par les tests se trouvent dans `tests/captures/`.
