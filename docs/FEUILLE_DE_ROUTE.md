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
  → 1. Intent Engine    réseau entraîné par Aura : opérations, complexité, ce qui manque
  → 2. Planner          étapes, dépendances, solution de repli
  → 3. Sélecteur        outil d'Aura d'abord ; modèle connecté seulement pour rédiger
  → 4. Exécuteur        tableaux, calculateur, bibliothèque, pages officielles, web
  → 5. Vérificateur     résultat du calcul, points oubliés, sources, fichier fabriqué
       satisfaisant : 6. réponse
       sinon        : 7. correction ou autre façon de faire, une fois
```

**Comprendre et planifier appartiennent à Aura.** Aucun modèle connecté n'y participe.

| Composant | Fichier |
|---|---|
| Intent Engine | `_shared/intention.ts`, `intention_traits.ts`, `intention_poids.ts` |
| Planner et exécution | `_shared/planificateur.ts` |
| Router | `_shared/routeur.ts` |
| Tool Executor | `_shared/executeur.ts` |
| Outils et leurs droits | `_shared/outils.ts` |
| Fiche commune des fournisseurs | `_shared/fournisseurs.ts` |
| Outils de tableau | `_shared/donnees.ts` |
| Rewriter | `_shared/redacteur.ts` |
| Verifier | `_shared/verificateur.ts` (et `noyau.ts` pour les points oubliés) |

Nourrir l'Intent Engine : ajouter des phrases dans `modele/intention/donnees.mjs`, puis `npm run intention`. Les nouveaux poids ne remplacent les anciens que si l'épreuve (`epreuve.mjs`, phrases jamais apprises) donne 90 % ou plus. Aucune conversation d'utilisateur n'y sert.

Mission « tableau » : vérifier le fichier, lire, calculer, chercher les anomalies, les contrôler, écrire la synthèse, fabriquer le fichier, le vérifier. Une étape en échec essaie son repli ; sinon, ce qui en dépend est sauté et la personne en est informée.

**Le Router choisit, les modèles exécutent.** `aiguiller` donne un métier à la demande ; `ordonner` range les modèles pour ce métier. Chaque suivant est un remplaçant.

| Demande | Métier ou outil | Règle |
|---|---|---|
| Remerciement, traduction, résumé d'un texte fourni | `rapide` | le petit modèle rapide passe avant un service lent |
| Question courante | `redaction` | le modèle le plus fort est gardé pour le difficile |
| Problème difficile, plusieurs étapes | `raisonnement` | un modèle qui réfléchit d'abord, même chez un autre service |
| Programme | `code` | le plus fort, puis les modèles spécialisés en code |
| Actualité, fait à vérifier | `web` | jamais pour traduire ou corriger un texte fourni |
| Tableau, calcul, document | outils d'Aura | aucun modèle pour les chiffres |
| Photo | modèle multimodal | champ `vision` de la fiche du fournisseur |

Santé, démarche, actualité et fait précis ne sont jamais confiés au métier `rapide`.

Changer de fournisseur : une fiche dans `fournisseurs.ts`. Brancher un serveur propre à Aura, au format « chat completions », sans toucher au code : secrets `AURA_SERVEUR_URL` (HTTPS), `AURA_SERVEUR_KEY`, `AURA_SERVEUR_MODELS`. Il reste dernier, sauf pour les métiers listés dans `AURA_SERVEUR_METIERS` (par exemple `rapide,redaction`) : les lui confier seulement après un examen réussi.

**L'Executor est la seule porte vers les outils.** Il contrôle dans l'ordre : outil connu, permission, nombre d'appels, entrée stricte, délai, forme du résultat. La réponse est toujours `{ ok, donnees }` ou `{ ok: false, erreur: { code, message } }`.

| Outil | Peut toucher | Appels par question |
|---|---|---|
| `calculer` | rien ; seul outil ouvert à un modèle | 12 |
| `chercher_web` | web, avec mémoire puis quota | 4 |
| `lire_lien` | page publique, contrôlée par `ssrf.ts` | 6 |
| `verifier_lien` | page publique, existence seulement | 4 |
| `lire_fichier` | dernier fichier de la personne, si elle l'a permis | 4 |
| `regarder_image` | images jointes au message | 1 |
| `analyser_tableau` | tableau joint | 1 |
| `fabriquer_fichier` | rien ; fichier vérifié avant remise | 3 |
| `chercher_bibliotheque` | base de données, lecture seule, sans SQL libre | 4 |
| `meteo` | service externe fixe | 2 |

Règles : l'identité vient du serveur, jamais de l'entrée ; un outil `modifie` exige l'administrateur et sa confirmation (aucun n'existe encore) ; un programme écrit par un modèle ne tourne jamais sur le serveur, seulement dans l'espace isolé du navigateur. Ajouter un outil : une fiche dans `outils.ts`.

**Le Verifier contrôle avec des preuves, jamais avec l'avis d'un modèle.** Il passe après la rédaction, avant la remise.

| Contrôle | Preuve | Si c'est faux |
|---|---|---|
| Exécution | journal des outils (`agir.faits`) | la phrase est remplacée par ce qui est vrai |
| Calculs | calculateur exact, sur chaque égalité et chaque total de tableau | réparé sur place, ou une seule reprise ; sinon la personne est prévenue |
| Sources | l'adresse est ouverte (`verifier_lien`) | retirée seulement si son absence est certaine |
| Fichier | lecture du fichier fabriqué | une reprise, puis demande des renseignements |
| Demande | nombre, tableau, points du plan | le passage manquant n'est ajouté que s'il comble l'écart |
| Étapes incomplètes | réponse coupée, bloc non fermé | noté au journal `aura-verif` |

Un nouveau texte écrit par un modèle repasse les mêmes contrôles. Dans le doute, le Verifier ne reproche rien.

**Le Rewriter corrige, le Verifier décide.** Le Verifier transmet des constats (`Issue` : type, gravité, valeur d'origine, valeur prouvée, preuve, place). Le Rewriter rend un `Resultat` en attente (`pending`) ; `accepter` fait repasser le texte entier devant le Verifier. Refusé, l'original est gardé.

| Module | Fonction | Règle |
|---|---|---|
| RW-01 Error Analyzer | `analyser` | sépare ce qui est prouvé de ce qui demande une réécriture |
| RW-02 Correction Planner | `planifier` | une correction par phrase, les défauts d'une phrase ensemble |
| RW-03 Semantic Rewriter | `messagesReecriture`, `lirePassages` | un modèle ne reçoit que les phrases fautives |
| RW-04 Fact & Calculation Corrector | `poser` | valeur du calculateur ou de la source, sans modèle |
| RW-05 Context Preserver | `trahit` | refuse un chiffre, un lien ou une source ajoutés ou perdus |
| RW-06 Response Rebuilder | `reconstruire` | seul le passage visé change |
| RW-07 Rewrite Validator | dans `reecrire`, avec `valider` | chaque phrase est jugée seule ; aucun nouveau défaut |

Deux essais au plus, 18 secondes au plus, un seul essai en mode économie, aucun appel pour le style seul ni à l'oral. Sans preuve, rien n'est remplacé : `signaler` prévient la personne. Une valeur est « établie » si elle vient de la personne, des sources, d'un usage courant ou d'ailleurs dans la réponse ; le calculateur suffit alors. « accepted » veut dire : plus aucun défaut connu. Journal : table `reecritures` (migration 064, passages modifiés seulement, adresses et numéros masqués, serveur seul, 90 jours au plus, effacé avec la conversation) ; `aura-reecrit` dans les journaux techniques, sans aucun texte.

Un modèle connecté reste un outil pour rédiger, et pour mettre un énoncé chiffré en opérations : elles sont vérifiées, puis calculées par Aura. Un calcul contenant un nombre que la personne n'a pas donné est écarté.

Journal : `aura-outil`, `aura-route`, `aura-intention`, `aura-mission`, `aura-noyau`, `aura-noyau-controle`, `aura-noyau-correction` (nombres seulement, jamais le texte des personnes).

Limites : les missions menées sans modèle ne couvrent que les tableaux ; l'Intent Engine comprend le français, et mal les fautes très fortes ; une seule correction par réponse ; le contrôle porte sur les calculs, les points et les sources, pas sur toute affirmation.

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

## Mise en service et retour arrière

1. Tout est vert (`Vérifications d'Aura`), sauvegarde faite, accord de la personne responsable.
2. Migration (ajout seul), puis `aura-fiches` déployée sur un commit précis.
3. Essai réel : une question, un fichier, lecture des journaux `aura-verif`, `aura-reecrit`, `aura-temps`.
4. En cas de recul : redéployer `aura-fiches` sur le commit précédent. La table `reecritures` peut rester : l'ancienne version ne l'utilise pas.
