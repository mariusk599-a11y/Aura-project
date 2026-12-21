# Aura — coûts API et monétisation (FCFA)

## Hypothèses (à mettre à jour)

- 1 USD = 600 FCFA (le franc CFA suit l'euro ; à réviser chaque trimestre).
- Prix publics décembre 2026, par million de jetons :

  | Modèle | Entrée | Sortie | Lecture du cache |
  |---|---|---|---|
  | Claude Opus 5.5 | 4 $ | 20 $ | 0,20 $ |
  | Claude Sonnet 5.5 | 2 $ | 10 $ | 0,10 $ |
  | Claude Haiku 5.5 (routeur) | 0,10 $ | 0,50 $ | — |

- Recherche et vectorisation :
  - Brave Search : 5 $ les 1 000 requêtes, avec 5 $ de crédit offert par mois. On compte 30 % de requêtes servies par le cache d'Aura.
  - Tavily : 0,008 $ par requête.
  - Voyage voyage-3.5-lite : environ 0,02 $ par million de jetons, négligeable.
- Réflexion : Opus 5.5 réfléchit toujours. Ces jetons sont facturés comme de la sortie. Estimation : +300 jetons en effort `low`, +1 000 en `medium`.
- Recettes : TVA 18 % incluse dans les prix affichés ; frais Mobile Money et passerelle ≈ 3 %.

## Coût par réponse

| Type de réponse | Jetons (entrée / cache / sortie) | Opus 5.5 | Sonnet 5.5 | Crédits facturés |
|---|---|---|---|---|
| Conversation simple | 1 300 / 1 500 / 600 | 0,018 $ ≈ **11 FCFA** | ≈ 5 FCFA | 1 |
| Réponse sourcée (web + base locale) | 3 300 / 1 500 / 1 000 + recherche | 0,037 $ ≈ **22 FCFA** | ≈ 12 FCFA | 2 |
| Rédaction (lettre, courriel) | 1 600 / 1 500 / 2 200 | 0,051 $ ≈ **31 FCFA** | ≈ 15 FCFA | 2 |
| Rédaction longue (rapport) | 1 800 / 1 500 / 3 500 | 0,078 $ ≈ **47 FCFA** | ≈ 23 FCFA | 3 |
| Code long (page, application) | 2 000 / 1 500 / 6 000 | 0,128 $ ≈ **77 FCFA** | ≈ 39 FCFA | 3 |
| Modification d'un fichier de ~32 000 caractères | 10 000 / 1 500 / 10 000 | 0,240 $ ≈ **144 FCFA** | ≈ 72 FCFA | 6 |

Le coût réel de chaque réponse est enregistré (`messages.cost_usd`) et suivi chaque jour dans `aura_quality_daily`. Ces estimations sont donc à remplacer par vos mesures dès la première semaine.

## Offres (déjà dans la base, modifiables dans la table `plans`)

| Offre | Prix TTC | Crédits | Validité | Recette nette par crédit* |
|---|---|---|---|---|
| Pack Découverte | 500 FCFA | 12 | 60 jours | 34 FCFA |
| Pack Régulier | 1 500 FCFA | 40 | 90 jours | 31 FCFA |
| Aura Pro | 3 500 FCFA / 30 jours | 100 | 30 jours | 29 FCFA |

\* Après TVA (18 %) et frais Mobile Money (3 %).

Avec Opus 5.5, le coût par crédit va de 11 à 26 FCFA selon l'usage. Toutes les offres restent donc bénéficiaires ; la marge la plus faible concerne le code long acheté via l'offre Pro.

**Barème affiché aux utilisateurs :**

- 1 crédit : question simple.
- 2 crédits : réponse sourcée, rédaction, analyse ou code.
- 3 crédits : long document ou code complet.
- Modification d'un gros fichier : +1 crédit par tranche de 10 000 caractères.
- Rien n'est décompté en cas d'échec, de refus ou d'arrêt.

## Le vrai risque : le gratuit

Un utilisateur gratuit actif pose en moyenne 2 questions par jour, soit environ **1 000 FCFA par mois de coût** avec Opus 5.5 (environ 520 FCFA avec Sonnet 5.5). Six cents utilisateurs gratuits actifs chaque jour coûteraient ~600 000 FCFA par mois.

Trois leviers sont déjà en place, à régler selon votre budget marketing :

1. **`AURA_FREE_PER_DAY`** (3 par défaut). Recommandation de lancement : **2**.
2. **`AURA_DAILY_BUDGET_FREE_USD`** : au-delà de ce montant dépensé dans la journée, les questions gratuites sont suspendues jusqu'au lendemain, et les clients payants ne sont pas touchés. Recommandation : **8 $ par jour**, soit environ 144 000 FCFA par mois au maximum.
3. **`AURA_FREE_MODEL`** (facultatif) : faire répondre les questions gratuites par `claude-sonnet-5-5`, environ deux fois moins cher. Par défaut, tout le monde a Opus 5.5 ; c'est à vous de décider si l'écart de qualité est acceptable pour le gratuit.

Les **outils hors ligne** (budget, lettre, fiche de cours, panne, résumé, démarches) sont gratuits et illimités : ils ne coûtent rien.

## Scénarios mensuels

Hypothèses : gratuit plafonné à 8 $ par jour ; 20 000 FCFA de frais fixes (Supabase Pro 25 $ + domaine) ; les payants utilisent 70 % des crédits achetés ; coût moyen de 14 FCFA par crédit avec Opus.

| Période | Clients payants | Panier mensuel | Recette nette | Coût d'usage | Gratuit | Résultat |
|---|---|---|---|---|---|---|
| Mois 1 (bêta) | 30 | 1 500 FCFA | 37 000 | 12 000 | 144 000 | **−139 000 FCFA** |
| Mois 3 | 150 | 1 800 FCFA | 222 000 | 71 000 | 144 000 | **−13 000 FCFA** |
| Mois 6 | 600 | 2 000 FCFA | 986 000 | 314 000 | 144 000 | **+509 000 FCFA** |

**Seuil de rentabilité : environ 165 clients payants par mois**, avec un panier de 1 800 FCFA.

Pour l'atteindre plus vite :

- **Offres B2B** : licences pour PME, écoles et cabinets (projets partagés, consignes de l'entreprise), à 15 000–50 000 FCFA par mois.
- **Packs d'entreprise** prépayés.
- **Partenariats** avec des associations professionnelles (enseignants, artisans, comptables).

## Points de vigilance

- Les factures Anthropic, Brave et Voyage sont en dollars et payées par carte : prévoyez une carte internationale et une alerte de dépense.
- Le cache des consignes système (≈ 1 500 jetons) ne se déclenche qu'au-delà du seuil minimal de taille du modèle. Vérifiez `cache_read_tokens` dans `messages` après la mise en service. S'il reste à 0, le cache ne s'applique pas, ce qui ajoute ~1 FCFA par réponse.
- Les montants de TVA et les obligations de facturation sont à valider avec un expert-comptable.
