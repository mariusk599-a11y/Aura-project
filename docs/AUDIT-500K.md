# Aura 500K — phase 0 : audit de l'existant et plan de migration

Audit du 24 décembre 2026. Aucune fonction ni donnée d'Aura n'a été modifiée. Les chiffres sont mesurés, sauf ceux marqués « estimation ».

## 1. L'essentiel

1. **Aura est déjà un assistant complet et testé.** Le cahier des charges ajoute surtout un registre, une chaîne de validation et un moteur capable d'enchaîner plusieurs compétences.
2. **Les 16 813 compétences sont des combinaisons.** Elles viennent de **616 briques écrites** : 412 domaines et 204 méthodes, plus 5 contrôles de famille. C'est utile, mais ce ne sont pas 16 813 fiches rédigées et validées une par une.
3. **Au sens du cahier des charges, 0 compétence est qualifiée aujourd'hui.** Aucune n'a de source citée, de version, de revue humaine ni de test de résultat. Elles ont passé des contrôles automatiques de forme, d'unicité et de déclenchement.
4. **500 000 compétences qualifiées ne sont pas atteignables avec les moyens actuels** (partie 5). L'architecture, elle, peut être construite dès maintenant.

## 2. État mesuré

| Élément | Mesure |
|---|---|
| Technologies | JavaScript (site), TypeScript/Deno (serveur), PostgreSQL/Supabase, Python (compétences, entraînement) |
| Serveur | 13 fonctions, 47 migrations, 39 tables, toutes avec RLS |
| Base de données | 282 Mo sur 500 Mo (offre gratuite), dont 217 Mo pour la bibliothèque |
| Compétences | 5 familles, 16 813 fiches, 522 octets en moyenne |
| Choix d'une compétence | environ 0,75 ms sur la machine de test |
| Usage réel | 7 réponses sur 29 ont ouvert une compétence depuis la mise en service du suivi ; 4 compétences différentes ; aucun avis |
| Tests | 92 serveur, 9 compétences, 9 entraînement, 100 questions d'examen, 9 suites pour le site ; vérification GitHub au vert |

Essais du choix actuel :

| Demande | Résultat |
|---|---|
| « comment faire un devis de plomberie ? » | `metiers-plombier-devis` : correct |
| « quelle est la capitale du Mali » | aucune : correct |
| « aide moi à écrire une lettre de motivation » | `administration-chomage-lettre` : discutable |
| « Analyse ce système, identifie la panne et propose une solution » | aucune : c'est l'exemple du cahier des charges |
| « prépare un budget de mariage puis rédige l'invitation et le planning » | une seule fiche, sur l'affiche : insuffisant |

## 3. Déjà présent, à corriger, à développer

| Module demandé | Déjà présent | À corriger | À développer |
|---|---|---|---|
| Interface | Site, voix, documents versionnés, fichiers | Discussion vocale à confirmer sur téléphone | Exploration publique des compétences, si utile |
| API | Connexion, validation, limites, journal, erreurs | — | Routes du registre |
| Registre | Identifiants uniques, famille, domaine, règles, pièges, limites | Fiches et briques non distinguées | Statuts, versions, sources, licences, risques, revues |
| Fiche à 32 champs | Environ 10 champs | — | Champs manquants, obligatoires selon le risque |
| Contrôle qualité | Forme, longueur, unicité, vocabulaire, demandes types | Aucun contrôle du résultat produit | Contrôles B à G |
| Doublons | Identifiants, titres et textes identiques (niveaux 1 et 2) | — | Niveaux 3 à 6, avec décision humaine |
| Rôles spécialisés | Relecture, tri des sources, prudence, exécution de code | — | Chaîne générateur → contrôleurs → publication, droits séparés |
| Orchestration | Choix d'une fiche, recherche, relecture | Demandes en plusieurs parties | Découpage, plan, étapes bornées, vérification |
| Exécution | Python, JavaScript et HTML isolés dans le navigateur | — | Trace par étape |
| Relations et compositions | — | — | Tout |
| Recherche | Par mots ; bibliothèque par le sens et par le texte | Recherche de compétences par mots seulement | Filtres par statut et par risque ; sens si le gain est mesuré |
| Console | Liste, essai, modification, désactivation, usage, journal | — | Statuts, revues, comparaison et retour de version, rapports |
| Sécurité | RLS partout, clés hors du site, second facteur, protection des liens | Protection contre les mots de passe divulgués désactivée | Droits du registre, historique non modifiable |
| Sauvegardes | Code sur GitHub | **Aucune sauvegarde automatique de la base n'est documentée** | Sauvegarde et restauration testée |
| Suivi | Santé du système, qualité, usage | Regroupement de l'actualité parfois trop lent | Mesures par lot et alertes |

L'organisation actuelle des dossiers est gardée. La recopier dans l'arborescence indicative casserait des liens sans rien apporter à l'utilisateur.

## 4. Correspondance des modules

| Cible | Existant à prolonger |
|---|---|
| `core/registry` | `competences/`, `_shared/competences.ts`, table `competences` |
| `core/orchestration` | `aura-fiches/fiches.ts` |
| `core/execution` | `_shared/code.ts`, `web/executer.html` |
| `core/search` | `_shared/search.ts`, `_shared/vecteurs.ts` |
| `agents/quality`, `agents/security` | `_shared/relecture.ts`, `_shared/prudence.ts`, `_shared/ssrf.ts` |
| `agents/tester` | `eval/`, `competences/tests/` |
| `database` | `supabase/migrations/` (la prochaine est la 048) |
| `observability` | `_shared/sante.ts`, vues de suivi |

## 5. Ce que 500 000 compétences qualifiées demandent

- **Tests.** Aura fournit au plus 280 réponses gratuites par jour pour tout le site. Un seul essai réel par compétence prendrait environ **1 786 jours, soit près de 5 ans**, sans plus répondre à personne.
- **Revue humaine.** À 10 minutes par fiche (estimation), 500 000 fiches représentent environ 83 000 heures.
- **Stockage.** Aux 522 octets actuels, il faut 261 Mo de texte brut ; il reste environ 218 Mo. Une fiche à 32 champs avec index et versions demanderait plutôt 1 à 2 Go (estimation), donc une offre payante.
- **Utilité.** Multiplier des combinaisons ferait monter le compteur, sans rendre les réponses meilleures.

**Règle proposée :** compter séparément les *briques écrites*, les *combinaisons possibles* et les *compétences qualifiées*. Seul le dernier nombre compte pour l'objectif.

Paliers proposés, chacun ouvert seulement si le précédent est réussi : 50 → 616 → 2 000 → 10 000 → au-delà selon les moyens.

## 6. Plan de migration

| Phase | Contenu | Condition de réussite |
|---|---|---|
| 1. Registre | 616 briques avec statut, version, risque, sources ; migration 048 additive | Les 16 813 fiches restent identiques ; tests au vert |
| 2. Qualité | Contrôles A à F, doublons, lot pilote de 50 | Rapport du lot, refus justifiés |
| 3. Base et droits | Revues, historique non modifiable, sauvegarde | Accès interdits testés ; restauration réussie |
| 4. Rôles de production | Générateur sans droit de publier, contrôleurs séparés | Une proposition non validée ne peut pas être publiée |
| 5. Orchestration | Jusqu'à 3 compétences par demande, étapes bornées | Mieux que l'existant sur des demandes composées |
| 6. Console | Revues, versions, comparaison, rapports | Parcours complet testé |
| 7. Volume | Essai à 500 000 lignes **fictives, hors production** | Temps de recherche mesuré |
| 8. Exploitation | Rapports, alertes, obsolescence | Suivi régulier |

L'ordre du cahier des charges est respecté. Seule la sauvegarde devrait passer avant la migration 048.

## 7. Points à décider

1. **Fiches actuelles.** « Ne jamais publier une compétence non validée » et « ne supprimer aucune fonction » se contredisent pour les 16 813 fiches en service. Proposition : elles restent actives, marquées « contrôle automatique seulement », et ne sont pas comptées comme qualifiées.
2. **Revue spécialisée.** Santé, droit, finances et sécurité demandent de vraies personnes compétentes. Une IA ne peut pas signer cette revue.
3. **Migration 048.** Elle ne sera appliquée à la base en service qu'avec l'accord du propriétaire.

## 8. Limites de cet audit

- Les demandes composées ont été essayées sur le choix de compétence, pas sur les réponses complètes d'Aura.
- L'usage mesuré est trop faible pour juger l'utilité des compétences.
- Aucun essai de charge ni de restauration n'a été fait.
