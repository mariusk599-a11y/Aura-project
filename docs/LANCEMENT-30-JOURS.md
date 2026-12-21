# Aura — plan de lancement en 30 jours

Objectif à J30 : **500 utilisateurs actifs, 30 clients payants, une note de satisfaction ≥ 80 %**, et un coût maîtrisé (plafond du gratuit respecté chaque jour).

## Semaine 1 — Mise en service (J1 à J7)

| Jour | Action | Responsable | Fait quand… |
|---|---|---|---|
| J1 | Créer le projet Supabase « aura » : libérer un emplacement gratuit en mettant en pause un projet inactif, ou passer en Pro (25 $/mois, recommandé pour les sauvegardes) | Fondateur | Projet actif |
| J1 | Créer les comptes Anthropic (clé API + alerte de dépense), Brave Search API et Voyage AI | Fondateur | 3 clés obtenues |
| J2 | Appliquer les migrations 001 à 003 ; activer la connexion invitée et le captcha ; renseigner l'URL du site | Technique | `npm run test:db` passe et les tables sont visibles |
| J2 | Déposer les secrets et déployer `aura-ask`, `aura-ingest`, `aura-pay` (voir README) | Technique | Une question test reçoit une réponse sourcée |
| J3 | Construire `aura.html` avec la clé publique ; héberger sur un domaine (ex. aura.ci) | Technique | Page accessible en 4G en moins de 3 s |
| J3–J5 | Rédiger et faire relire 30 fiches de la base locale : 10 démarches courantes (CNI, passeport, acte de naissance, casier judiciaire, permis), 10 sur le travail (contrat, préavis, congés, CNPS), 10 sur l'entreprise (CEPICI, formes OHADA, impôts de base) | Rédacteur + relecteur | 30 fiches publiées, chacune avec source officielle et date |
| J6 | Lancer `npm run eval` sur les 20 questions types ; corriger consignes et fiches jusqu'à ≥ 18/20 | Technique | Rapport dans `eval/resultats/` |
| J7 | Ouvrir un compte CinetPay marchand, tester un achat réel de 500 FCFA avec Orange Money et Wave | Fondateur | Crédits reçus automatiquement |

## Semaine 2 — Bêta fermée (J8 à J14)

- 50 testeurs choisis dans 4 profils : enseignants, employés de bureau, artisans ou commerçants, développeurs débutants. Groupe WhatsApp dédié.
- Réglages : `AURA_FREE_PER_DAY=5` pendant la bêta, `AURA_DAILY_BUDGET_FREE_USD=5`.
- Chaque soir, lire `aura_feedback_a_revoir` et `aura_safety_daily`. Chaque 👎 se termine par une fiche corrigée, une consigne ajustée ou une question ajoutée à `eval/questions.json`.
- Indicateurs suivis :
  - satisfaction ≥ 75 % ;
  - réponses sourcées citant au moins une source ≥ 90 % ;
  - premier mot en moins de 3 s ;
  - échecs < 2 %.

## Semaine 3 — Lancement public (J15 à J21)

- Réglages publics : `AURA_FREE_PER_DAY=2`, `AURA_DAILY_BUDGET_FREE_USD=8`.
- Contenu : 6 vidéos courtes (TikTok, Facebook, WhatsApp Status), une par mode Travailleurs, chacune montrant une vraie démarche (« le dossier du passeport en 30 secondes »).
- Partenariats : 2 associations (enseignants, artisans) et 1 école de code, avec un code « 10 crédits offerts » via un bonus du grand livre (`reason = 'bonus'`).
- Présence : stand d'une journée dans une université d'Abidjan, avec démonstration voix et budget.

## Semaine 4 — Monétisation et B2B (J22 à J30)

- Relances dans l'application quand le quota est atteint : bouton « Recharger » en 500 FCFA (déjà en place).
- 10 rendez-vous avec des PME ou écoles pour une offre équipe (projets partagés, consignes maison) à 25 000 FCFA par mois ; viser 2 pilotes signés.
- Bilan J30 : coûts réels par type de réponse, choix définitif du modèle pour le gratuit (`AURA_FREE_MODEL`), prix des packs, priorités de l'étape 3 (exécution de code isolée) et de l'étape 4 (photo de document).

## Règles de conduite

- Jamais de promesse d'infaillibilité : Aura « vérifie et cite », elle ne « sait pas tout ».
- Aucune fiche publiée sans source officielle, date de vérification et relecteur.
- Mentions légales et politique de confidentialité validées par un juriste avant J15.
