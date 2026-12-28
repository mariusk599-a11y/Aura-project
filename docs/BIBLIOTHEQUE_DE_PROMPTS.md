# La bibliothèque de prompts

Objectif : 1 000 prompts, 25 catégories de 40. Les textes sont dans `web/src/prompts.js` ; leur présentation est fixée par `ECRIRE_LES_PROMPTS.md`.

| N° | Catégorie | Écrits | Objectif |
|---|---|---|---|
| 1 | Programmation et logiciels | 2 | 40 |
| 2 | Sites et pages web | 0 | 40 |
| 3 | Serveurs, API et architecture | 0 | 40 |
| 4 | Applications mobiles et ordinateur | 0 | 40 |
| 5 | Sécurité informatique | 1 | 40 |
| 6 | Réseaux et télécommunications | 0 | 40 |
| 7 | Linux, Windows et administration | 0 | 40 |
| 8 | Cloud et déploiement | 0 | 40 |
| 9 | Bases de données et SQL | 0 | 40 |
| 10 | Intelligence artificielle | 1 | 40 |
| 11 | Automatisation et agents | 0 | 40 |
| 12 | Analyse de données | 1 | 40 |
| 13 | Industrie et électronique | 0 | 40 |
| 14 | Création graphique, 3D et musique | 3 | 40 |
| 15 | Bureautique et productivité | 1 | 40 |
| 16 | Études et apprentissage | 2 | 40 |
| 17 | Rédaction et recherche | 3 | 40 |
| 18 | Emploi et carrière | 1 | 40 |
| 19 | Création d’entreprise | 0 | 40 |
| 20 | Commerce, vente et marketing | 1 | 40 |
| 21 | Gestion, comptabilité et finances | 0 | 40 |
| 22 | Droit et démarches | 1 | 40 |
| 23 | Santé et prévention | 0 | 40 |
| 24 | Vie quotidienne et voyages | 0 | 40 |
| 25 | Analyse et décision | 1 | 40 |
| | **Total** | **18** | **1 000** |

## Règles
- Aucun prompt abandonné : un prompt déjà écrit compte dans sa catégorie ; un sujet absent s'ajoute à la plus proche.
- Pas de doublon : deux prompts d'une même catégorie donnent deux résultats différents.
- Chaque lot passe les tests (`tests/prompt_cadre_test.ts`) avant le suivant.
- Santé, droit, argent et sécurité : informer et préparer, sans remplacer un professionnel ; sécurité défensive seulement.

## Qui décide
Aura Core comprend la demande, choisit la méthode et les outils, puis vérifie le résultat. Un prompt n'est qu'une consigne de travail : `_shared/prompt_cadre.ts` sépare la demande (lue par Aura Core) des consignes (lues par le modèle).
