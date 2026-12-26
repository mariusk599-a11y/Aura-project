# Aura : audit, architecture cible et feuille de route

État au 26 décembre 2026. Principe : une intelligence fiable et mesurée avant le nombre de fonctions. Rien n'est « fait » sans test.

## 1. Ce qui existe vraiment

| Domaine | En service | Ce qui manque |
|---|---|---|
| Compréhension | Règles gratuites, correction des fautes, et Aura Core pour les demandes composées | Beaucoup de décisions restent des règles de mots |
| Modèles | Plusieurs services, relais automatique en cas de panne, choix manuel | Mesure de qualité par modèle et par type de question |
| Recherche | Bibliothèque, pages officielles, web, sources citées | Recherche approfondie : étapes visibles, pause, reprise, annulation |
| Vérification | Relecture avec sources, calculs exacts, points oubliés | Contrôle des affirmations sans source |
| Mémoire | Souvenirs, sujet en cours, projets avec consignes | Modifier et exporter ses souvenirs |
| Documents | Word, PDF, Excel, PowerPoint ; lecture de pièces | Recherche dans tous les fichiers d'une personne |
| Voix | Conversation orale | Caméra et partage d'écran ; preuve sur plusieurs téléphones |
| Création | Images, vidéo assemblée, maquettes, applications, code | Modification fine d'un projet à plusieurs fichiers |
| Agents, automatisation | Rappels, veille d'emploi | Tâches programmées générales, actions avec accord |
| Langues d'Afrique | Français et langues du modèle | Dioula, baoulé, bété : non annoncés tant qu'ils ne sont pas testés avec des locuteurs |

## 2. Aura Core

```
Demande
  → 1. Analyseur        règles gratuites : simple, composée, suite, calcul, urgence
  → 2. Planificateur    petit modèle : but, recherches, calculs, points à traiter
  → 3. Sélecteur        modèle et outils selon la difficulté ; relais si un service tombe
  → 4. Exécuteur        bibliothèque, pages officielles, web, calculateur exact
  → 5. Vérificateur     résultat du calcul, points oubliés, sources
       satisfaisant : 6. réponse
       sinon        : 7. correction, une seule fois, puis réponse
```

Fichiers : `supabase/functions/_shared/noyau.ts` et `aura-fiches/fiches.ts`. Règles :

- une question simple ne passe pas par le planificateur : ni délai, ni quota en plus ;
- le plan est une proposition : un calcul contenant un nombre que la personne n'a pas donné est écarté, les coordonnées sont retirées des recherches ;
- plan en retard (4,5 s) ou illisible : les règles habituelles répondent ;
- une correction n'est gardée que si elle arrive au résultat exact ;
- santé, détresse, conversation orale, images et fichiers gardent leur propre chemin.

Journal : `aura-noyau`, `aura-noyau-controle`, `aura-noyau-correction` (nombres seulement, jamais le texte des personnes).

Limites : une seule correction par réponse ; le contrôle porte sur les calculs, les points et les sources, pas sur toute affirmation ; le plan dépend d'un modèle, donc peut se tromper.

## 3. Feuille de route et critères

| Phase | Contenu | Validée quand |
|---|---|---|
| 0. Audit | Ce document | Fait |
| 1. Stabilisation | Non-régression, examen de nuit | 9/10 ou plus pendant 7 nuits de suite, aucun échec de sécurité |
| 2. Aura Core | Plan, outils, vérification, correction | 30 demandes composées : 90 % des points traités, 100 % des calculs justes ; moins de 6 s de délai ajouté dans 9 cas sur 10 |
| 3. Choix du modèle | Notes par type de question | Le modèle choisi gagne ou égale l'ancien à l'examen |
| 4. Mémoire | Consulter, modifier, exporter, effacer | Chaque action testée ; rien n'est gardé sans accord |
| 5. Recherche approfondie | Étapes, pause, reprise, annulation | 10 sujets : chaque affirmation importante a une source ouverte et exacte |
| 6. Vision et voix | Caméra, continuité orale | 10 conversations de 5 minutes sur 3 téléphones, sans coupure |
| 7. Code et création | Projets à plusieurs fichiers | Le projet s'ouvre et fonctionne sans retouche dans 8 cas sur 10 |
| 8. Agents | Actions avec accord | Aucune action sans confirmation, même face à un texte piégé |
| 9. Automatisation | Tâches programmées sur le serveur | 100 exécutions de suite, téléphone éteint |
| 10. Apprendre et langues | Parcours, langues locales | Avis de locuteurs et d'enseignants avant toute annonce |
| 11. Ouverture | Sécurité, charge, coûts | Charge prévue tenue pendant une heure ; capacité des modèles suffisante |

Ordre conseillé après la phase 2 : mesurer (3), mémoire (4), recherche approfondie (5), puis tâches programmées (9).

## 4. Règles constantes

Aucune clé dans le site. Aucune donnée supprimée ni décision risquée sans accord. Aucune réponse simulée, aucun bouton sans effet. Tests complets avant chaque mise en ligne.
