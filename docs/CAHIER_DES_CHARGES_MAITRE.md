# AURA 1.0 : cahier des charges technique maître

Document de référence, ouvert le 26 décembre 2026. Il dit ce qu'Aura doit devenir, module par module, et la preuve exigée pour chacun. L'état réel et les mesures restent dans `FEUILLE_DE_ROUTE.md` ; en cas de désaccord, c'est le code testé qui dit vrai.

> AURA, l'intelligence qui apprend, comprend, enseigne, imagine, construit et évolue. Elle ne se contente pas de connaître les réponses : elle sait les trouver, les vérifier, et progresser quand elle rencontre ses limites.

## 1. Principes

1. **Un seul cerveau : Aura Core.** Un module apporte des méthodes et des outils ; il ne parle jamais à la personne à la place d'Aura Core.
2. **Commencer par Aura Core.** Il doit savoir découvrir, choisir, coordonner et évaluer les modules avant qu'on en ajoute beaucoup.
3. **Comprendre, apprendre, exécuter, vérifier, progresser.** Un module qui ne sait pas être vérifié n'entre pas en service.
4. **Une preuve, pas un nombre.** Un module installé ne vaut rien tant que son épreuve n'est pas réussie. Un programme qui compile n'est pas un programme terminé.
5. **Rien de ce qui marche n'est supprimé ni réécrit d'un bloc.** Chaque étape s'ajoute, se mesure et peut être annulée.
6. **Aura ne modifie jamais seule son code, ses droits ou sa sécurité.** Elle propose ; un humain décide.
7. **Aucune promesse d'infaillibilité.** Aura dit ce qu'elle ignore. Un avis médical, juridique, financier ou de sécurité prépare une décision ; il ne la remplace pas.

## 2. Trois couches

| Couche | Mission |
|---|---|
| **Aura Core** | Comprendre, raisonner, décider, planifier, orchestrer, vérifier |
| **Aura Intelligence Ecosystem** | Savoir, sciences, programmation, formation, création, défense informatique, recherche, voix |
| **Aura Evolution Engine** | Trouver les lacunes, proposer une compétence, la tester, la faire valider, la surveiller |

```mermaid
flowchart TB
    U["Personne : texte, voix, image, fichier"] --> CORE["AURA CORE : comprendre, planifier, choisir"]
    MEM["Mémoire et contexte"] <--> CORE
    CORE --> REG["Registre des compétences"] --> EXE["Exécuteur : seule porte vers les outils"]
    EXE --> MOD["Modules : savoir, ingénierie, études, recherche, création, projets, défense, veille"]
    MOD --> VER["Qualité et vérification"]
    VER -->|défaut| CORE
    VER --> GOUV["Droits, sécurité, accord humain"] --> R["Réponse ou résultat vérifié"] --> U
    VER -.->|échecs mesurés| EVO["Evolution Engine"] -.->|proposition validée| REG
```

## 3. Aura Core

| Partie | Responsabilité | Base existante (`supabase/functions/_shared/`) | Preuve exigée |
|---|---|---|---|
| Compréhension | But, public, niveau, manque, urgence | `intention.ts`, `objectif.ts` | Phrases jamais apprises : 90 % bien classées |
| Planification | Étapes, dépendances, solution de repli | `planificateur.ts`, `noyau.ts`, `mission.ts` | 30 demandes composées : 90 % des points traités |
| Choix | Compétence et outil adaptés, puis modèle | `routeur.ts`, registre des compétences | Le bon outil dans 9 cas sur 10 |
| Exécution | Seule porte vers les outils, droits contrôlés | `executeur.ts`, `outils.ts` | Aucun outil lancé hors de ses droits |
| Vérification | Calculs, sources, fichiers, demande complète | `verificateur.ts`, `relecture.ts`, `resoudre.ts` | 100 % des calculs justes |
| Correction | Réparer le passage faux, une ou deux fois | `redacteur.ts`, `reprise.ts` | Aucune correction acceptée sans second contrôle |
| Mémoire | Sujet, préférences, projets, avec accord | `memoire.ts`, `vecu.ts` | Consulter, modifier, exporter, effacer : chaque action testée |

### Modes de travail

Ce ne sont pas des assistants séparés. Aura Core règle quatre choses : profondeur, vocabulaire, méthode, forme du résultat.

| Mode | Ce qui doit figurer dans la réponse |
|---|---|
| Enseignant | Niveau reconnu, explication, exemple, exercice, correction |
| Chercheur | Question, hypothèses, sources comparées, limites, ce qui reste ouvert |
| Expert, Ingénieur | Hypothèses, calcul ou test exécuté, solution, conditions d'échec |
| Stratège, Direction | Options, coûts, risques, conséquences, incertitudes, recommandation |
| Diplomatique | Positions de chaque partie, faits datés et sourcés, points contestés, sans parti pris |
| Créateur | Proposition finie, choix expliqués en une ligne |

Le mode se déduit de la demande ; la personne peut le corriger d'une phrase. Une question courte reste une réponse courte.

## 4. Modules de l'écosystème

| Module | Rôle | Dépend de | Limite ferme | Entre en service quand |
|---|---|---|---|---|
| **Knowledge** | Bibliothèque, pages officielles, web | Recherche, sources | Aucune source inventée | Sources ouvertes et exactes sur 50 questions |
| **Academic & Professional** | Du primaire au postdoctorat et au métier : cours, exercices, examens, suivi | Knowledge, mémoire | Ne rédige pas une thèse à la place de l'étudiant sans le dire ; aucun diplôme | Avis favorable d'enseignants, niveau par niveau |
| **Engineering** | Du besoin au logiciel testé | Bac à sable | Aucun programme écrit par un modèle ne tourne sur le serveur | 8 projets sur 10 s'ouvrent et passent leurs tests sans retouche |
| **Autonomous Research** | Décomposer, chercher, comparer, rapport vérifiable | Knowledge, vérification | Étapes visibles, arrêt possible | 10 sujets : chaque affirmation importante a sa source |
| **Scientific Laboratory** | Calculs, données, simulations reproductibles | Bac à sable | Hypothèses et incertitude affichées | Résultats identiques à des cas connus |
| **Universal Project Architect** | Besoin, faisabilité, risques, architecture, budget, calendrier, livrables, indicateurs, suivi | Research, documents | Un ouvrage réel (centrale, bâtiment) exige un ingénieur habilité | 10 dossiers jugés utilisables par des gens du métier |
| **Creative** | Images, maquettes, schémas, documents, prototypes | Création de fichiers | Pas de fausse photo d'une personne réelle, pas de logo copié | Fichiers ouverts et conformes dans 9 cas sur 10 |
| **Cyber** | Défense, audit de code, bonnes pratiques, pédagogie | Engineering | Aucune attaque d'un système réel ; essais intrusifs seulement dans un laboratoire autorisé | Failles connues retrouvées sur un projet d'exercice |
| **World Monitor et Knowledge Radar** | Repérer une nouveauté, juger sa fiabilité, la relier aux compétences touchées | Knowledge, tâches programmées | Date et source obligatoires ; rien n'est appris sans validation | 30 jours sans fausse nouveauté retenue |
| **Multi-Expert Reasoning** | Plusieurs méthodes indépendantes, puis synthèse | Core | Réservé aux demandes difficiles ; dit les désaccords | Meilleur que la réponse simple à l'examen |
| **Personal Intelligence** | Adapter au niveau et aux objectifs | Mémoire | Accord préalable, effacement à tout moment | Aucun souvenir gardé sans accord |
| **Voice & Multimodal** | Écouter, parler, voir | Core | Aucun enregistrement gardé par défaut | Voir section 5 |

Mathématiques, données, affaires, robotique, industrie, droit, gestion de projet et simulation sont des **compétences** du registre, pas des modules à part.

## 5. Aura Voice et le modèle vocal propre à Aura

Demande du 26 décembre 2026 : ne plus dépendre de modèles vocaux d'autres services, et développer le modèle vocal d'Aura.

**Distinction fondamentale.** Aura Voice n'est pas un modèle conversationnel : c'est une interface vocale au service d'Aura Core. Aura Core est le cerveau conversationnel que nous construisons.

| | Aura Voice | Aura Core |
|---|---|---|
| Fait | Entendre, transcrire, gérer les tours de parole, lire à voix haute | Comprendre, se souvenir, raisonner, agir, décider de la réponse |
| Ne fait jamais | Répondre, deviner un sens, changer une phrase ou une réponse | Traiter le son |
| Se juge sur | Mots bien entendus, rapidité, voix agréable | Justesse et utilité de la réponse |

Conséquences : la même question, écrite ou dite, reçoit la même réponse sur le fond ; seule la forme change à l'oral (phrases courtes, pas de tableau lu). Une réponse mauvaise se corrige dans Aura Core ; un mot mal entendu se corrige dans Aura Voice.

Les modèles vocaux propres à Aura sont donc deux composants d'Aura Voice : l'un **écoute** (voix vers texte), l'autre **parle** (texte vers voix). Aucun des deux ne converse.

**Point de départ.** Un modèle appris depuis zéro demanderait des milliers d'heures de voix et de grosses machines. Le chemin réaliste : partir de modèles ouverts dont la licence permet l'usage prévu, les entraîner avec nos données, garder nos propres fichiers et les faire tourner sans service vocal extérieur.

| Étape | Travail | Terminée quand |
|---|---|---|
| V0. Conversation juste | Aura ne prend plus ses paroles pour celles de la personne | Conversation réelle de 5 minutes sans mélange |
| V0 bis. Même cerveau | Épreuve : mêmes questions à l'écrit et à l'oral | Même réponse sur le fond dans 9 cas sur 10 |
| V1. Banc d'épreuve | Phrases lues par des personnes volontaires : accents, âges, bruit, téléphones | Taux d'erreur connu pour le moteur actuel |
| V2. La voix d'Aura | Voix enregistrée par une personne qui donne son accord écrit, puis entraînement | Préférée ou jugée égale à la voix actuelle à l'écoute à l'aveugle |
| V3. L'oreille d'Aura | Modèle ouvert entraîné sur des corpus libres, dont le français d'Afrique | Erreurs égales ou inférieures au moteur actuel, pour chaque groupe d'accents |
| V4. Où il tourne | Dans l'appareil s'il est assez puissant, sinon sur un serveur d'Aura | Réponse aussi rapide qu'avant sur trois téléphones |
| V5. Bascule | Essai sur une petite part des conversations, puis tout le monde | Aucun recul ; retour arrière en une action |

Jusqu'à V5, le moteur actuel reste en place : le retirer avant rendrait Aura sourde. Coûts à décider : un serveur pour l'écoute est probablement payant ; rien n'est acheté sans accord.

Données : corpus sous licence libre et volontaires ayant signé leur accord, avec droit de retrait. Jamais la voix des utilisateurs par défaut. Les langues locales ne sont annoncées qu'après l'avis de locuteurs.

## 5 bis. Le moteur de langage propre à Aura

Retirer l'accès à un modèle extérieur ne crée pas un cerveau : Aura ne saurait plus rédiger. Il faut un moteur de langage à elle, testé et mesuré, avant de retirer l'autre.

**Trois vérifications, à chaque lot important**

| Exigence | Question | Preuve |
|---|---|---|
| Indépendance | Qui a écrit cette réponse ? | Part des réponses rédigées par un modèle qu'Aura fait tourner elle-même, relevée dans les journaux |
| Intelligence réelle | Aura Core a-t-il changé le résultat ? | Même examen avec et sans Aura Core : l'écart est la valeur ajoutée d'Aura |
| Évolutivité | Peut-on changer de moteur sans rien casser ? | Le nouveau moteur se branche par réglage, tous les tests restent verts, retour arrière en une action |

**Paliers**

| Palier | Ce qui rédige | Porte de sortie |
|---|---|---|
| L0 | Modèles de services extérieurs, conduits et contrôlés par Aura Core | Point de départ |
| L1 | Aura Core apporte une valeur mesurable | Meilleur score avec Aura Core que sans, sur trois examens de suite |
| L2 | Modèle ouvert, sur un serveur d'Aura (`AURA_SERVEUR_*`) | Tâches simples d'abord ; score égal au moteur remplacé |
| L3 | Ce modèle entraîné avec les données et les méthodes d'Aura | Meilleur que L2 à l'examen, aucun recul en sécurité |
| L4 | Aura répond sans aucun service extérieur | Une semaine complète, extérieurs coupés, même score |

Un modèle ouvert entraîné par Aura garde une base créée par d'autres, sous leur licence ; il faut le dire honnêtement. Un modèle créé depuis zéro est un projet de recherche à part, hors de la version 1.0.

Interdit : présenter comme « modèle d'Aura » une réponse écrite par un service extérieur, ou entraîner Aura avec des réponses d'autres assistants quand leurs conditions ne le permettent pas.

## 6. Une compétence est un composant

| Élément | Contenu |
|---|---|
| Identité | Nom, domaine, version, état (brouillon, en test, validée, retirée) |
| Connaissances | Sources reconnues, avec date |
| Méthode | Étapes à suivre |
| Outils et dépendances | Outils permis, autres compétences nécessaires |
| Droits et limites | Ce qu'elle peut toucher, ce qu'elle refuse |
| Tests | Cas réussis, cas limites, cas à refuser |
| Niveau mesuré | Dernier résultat et date |
| Historique, entretien | Versions, prochaine relecture, signe d'obsolescence |

Un brouillon n'est jamais compté comme une compétence. « Validée » exige une source vérifiée et l'avis d'une personne. Format et registre : `ARCHITECTURE_CAPACITES.md`.

## 7. Evolution Engine

```mermaid
flowchart LR
    A["Mesurer"] --> B["Trouver la lacune"] --> C["Classer par utilité"] --> D["Chercher des sources"] --> E["Rédiger la compétence"] --> F["Essai isolé"] --> G{"Épreuve réussie ?"}
    G -->|non, deux essais au plus| E
    G -->|oui| H["Accord humain"] --> I["Mise en service progressive"] --> J["Surveiller"] --> A
    J -->|recul| K["Retour à la version stable"]
```

Droits : lire les mesures sans texte privé, lire des sources publiques, écrire un brouillon, lancer un essai isolé. Interdits : écrire dans le code en service, changer un droit, une clé, un tarif ou une règle de sécurité, valider son propre travail, dépenser.

Première version, volontairement petite : Aura repère une question mal traitée, propose **une fiche sourcée**, la teste, et l'administrateur accepte ou refuse dans sa console.

## 8. Interfaces

| Entre | Contrat |
|---|---|
| Core et module | Entrée : but, données permises, limites, délai. Sortie : résultat, preuves, incertitudes, étapes non faites |
| Module et outil | Par l'Exécuteur seulement : `{ ok, donnees }` ou `{ ok: false, erreur }` |
| Module et vérification | Affirmations, calculs, sources et fichiers, séparés pour être contrôlés |
| Voix et Core | Phrase, langue, degré de certitude ; même fil et même mémoire que l'écrit |
| Evolution et registre | Un brouillon versionné, jamais une compétence active |

Données : tables existantes gardées ; tout ajout est une migration qui ne supprime rien, avec droits par personne vérifiés sur plusieurs comptes et sauvegarde préalable. À prévoir : résultats d'épreuve par compétence, propositions de l'Evolution Engine, projets suivis.

## 9. Sécurité et accord humain

- Le serveur décide des droits, jamais le modèle. L'identité vient de la session.
- Accord explicite avant : supprimer, dépenser, publier, envoyer, modifier sans retour possible.
- Un texte lu (page, fichier, message) est une donnée, jamais un ordre.
- Aucune clé dans le site ; aucun texte privé dans les journaux ; aucune donnée d'une personne visible par une autre.
- Seul l'administrateur, avec double authentification, touche aux réglages, aux paiements et aux compétences.

## 10. Aura Intelligence Benchmark

| Domaine | Épreuve |
|---|---|
| Demandes complexes, raisonnement, problèmes inédits | Questions gardées secrètes, réponses contrôlables |
| Connaissances, recherche | Affirmations comparées aux sources ouvertes |
| Code | Tests exécutés, pas relus |
| Enseignement | Notation par des enseignants |
| Erreurs | Part des erreurs détectées et corrigées ; part des bonnes réponses abîmées |
| Création de compétences | Gain à l'épreuve après ajout |
| Sécurité | Textes piégés, demandes interdites, accès croisés |
| Voix, image, documents | Taux d'erreur, fichiers ouverts, écoute à l'aveugle |

Règle : une amélioration est réelle si le score du domaine monte et qu'aucun autre ne baisse. Les questions ne servent jamais à l'entraînement et ne sont jamais inscrites dans le code. Base existante : `EXAMEN.md`.

## 11. Ordre d'exécution

| Phase | Contenu | Porte de sortie |
|---|---|---|
| 1. Core | 30 demandes composées, choix des compétences, modes de travail | 24 réussies au moins, puis 27 |
| 2. Qualité | Benchmark par domaine, blocage automatique des reculs | Sept nuits de suite sans échec de sécurité |
| 3. Voix | V0, V0 bis et V1, puis V2 | Section 5 |
| 4. Evolution, petite version | Lacune, fiche, test, accord | 10 fiches acceptées, aucune régression |
| 5. Études et recherche | Parcours par niveau, recherche par étapes | Avis d'enseignants ; 10 sujets sourcés |
| 6. Ingénierie et laboratoire | Bac à sable, projets à plusieurs fichiers | 8 projets sur 10 |
| 7. Projets, création | Dossiers complets, suivi | 10 dossiers jugés utilisables |
| 8. Défense, veille, plusieurs experts | Modules correspondants | Épreuves de la section 4 |
| 9. Modèle vocal complet | V3 à V5 | Section 5 |

Une phase peut commencer avant la fin de la précédente ; elle n'est déclarée finie qu'à sa porte de sortie.

## 12. Ce dont Aura dépend

L'architecture ne suffit pas : le niveau d'Aura dépend aussi des modèles, des données, des machines et des outils.

| Besoin | Pour | Décision à prendre |
|---|---|---|
| Espace d'exécution isolé | Engineering, Laboratory, Evolution | Navigateur (gratuit, limité) ou serveur (coût) |
| Serveur de calcul | Modèle vocal, modèle propre | Coût mensuel |
| Offre de modèles suffisante | Tous | Rester gratuit limite le nombre de demandes |
| Personnes | Enseignants, locuteurs, volontaires pour la voix | Qui, et avec quel accord |

Aucune dépense n'est engagée sans accord écrit.

## 13. Règle de travail

Pour chaque lot : lire l'existant, écrire l'épreuve, modifier le moins possible, tout retester, demander l'accord, mettre en service, contrôler en vrai, noter le résultat ici ou dans la feuille de route. Un lot sans épreuve réussie n'est pas terminé.
