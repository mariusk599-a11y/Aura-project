# Sources qui valident une compétence

**Règle** : uniquement des organismes reconnus, les plus fiables de leur domaine (institution publique, norme officielle, université, documentation de l'éditeur). Ni encyclopédie ouverte, ni blog, ni site commercial sans autorité dans le domaine. La liste est dans `supabase/functions/_shared/sources_pilote.ts` (lots 2 à 7 : `sources_lot2.ts` à `sources_lot7.ts`) ; un test refuse tout autre site.

1. Trouver la page, recopier **mot pour mot** la phrase qui appuie la fiche, écrire quelle règle elle confirme (et rien de plus).
2. `node scripts/verifier-sources.mjs` relit chaque page et cherche la phrase.
3. Une personne lit la fiche et la source dans la console (*Compétences → Fiches à valider*) et donne son avis. Une IA ne signe jamais de sa propre initiative : si l'administrateur dit dans la conversation qu'il a lu un lot et demande de l'enregistrer, l'avis est noté à son nom avec cette précision (lot pilote, 24/12/2026).
4. Risque élevé (santé, droit, argent, sécurité) : l'avis doit venir d'une personne du métier.

Une source appuie une partie de la fiche, pas toujours toute la fiche. Si le texte d'une fiche change, sa source et son avis ne comptent plus : elle repasse en validation. Les pages d'OpenStax sont en CC BY-NC-SA : on cite une phrase, on ne les importe pas dans la bibliothèque.

Le lot 4 (démarches surtout) cite Service Public, le site officiel de l'État français, en Licence Ouverte 2.0. Ces phrases décrivent la règle **en France** : elles appuient la méthode de la fiche, pas la règle d'un autre pays. Les fiches à risque modéré peuvent être validées par l'administrateur ; celles à risque élevé, jamais.

Le lot 5 (vie quotidienne, métiers, création, études) cite surtout des organismes publics américains et britanniques. Même limite : une règle de l'OSHA, de la FDA ou du HSE appuie le geste de prudence, elle ne dit pas la loi du pays de la personne.

Le lot 6 termine les fiches à risque faible ou modéré : 95 sourcées, 6 laissées sans source faute de page d'un organisme reconnu qui confirme leur règle (`creation-enigme`, `creation-improvisation`, `creation-message`, méthodes `creation-nomspersos`, `quotidien-astuces`, `quotidien-routine`). Trois organismes sont des associations de métier (carrelage, mousse, fil à tricoter) : autorité dans leur domaine, mais pas neutres sur le choix d'un produit.

## Validation en groupe

Dans la console, on peut afficher 10, 25, 50, 100 ou toutes les fiches, en cocher autant qu'on veut et les valider ensemble. Chaque fiche reçoit son propre avis, signé, avec un motif qui dit « Validation groupée » : l'historique distingue ainsi une fiche lue une par une d'une fiche acceptée après sondage. Les fiches à risque élevé restent refusées par la base tant qu'une personne du métier n'a pas donné son avis. Un avis peut toujours être repris.

## Fiches à risque élevé : avis d'un professionnel

Le lot 7 donne une source officielle aux 65 fiches à risque élevé. **Une source ne suffit pas à les valider** : il faut l'avis d'une personne du métier. Les phrases viennent d'organismes français, britanniques et américains : elles appuient un geste ou une méthode, elles ne disent pas la loi du pays de la personne.

Dans la console (*Compétences → Avis d'un professionnel*), l'administrateur choisit le métier, puis recopie ce que la personne a réellement répondu : juste, à corriger ou à retirer, avec sa remarque. Le classement par métier est dans `supabase/functions/_shared/metiers_revue.ts` ; un test vérifie que les 65 fiches y sont.

- « Juste » valide la fiche. « À corriger » et « À retirer » la refusent ; la fiche reste utilisée par Aura tant qu'on ne la désactive pas dans la liste des compétences.
- Le nom est gardé dans une seule table (`aura_skill_professionnels`), avec l'accord de la personne. Sur demande, on l'efface : ses avis ne comptent plus et les fiches qui ne tenaient que par elle repassent en validation. Le métier et la remarque restent dans l'historique, sans nom : n'écrivez jamais un nom dans une remarque.
- Le numéro professionnel n'est pas enregistré. On n'invente jamais un avis.

## Réseaux de l'audit
Pays et opérateur des adresses IP : iptoasn.com (domaine public, PDDL), copie du 24/12/2026 dans `web/reseaux/`. Mise à jour : télécharger `ip2asn-v4.tsv.gz` et `ip2asn-v6.tsv.gz`, puis `node scripts/reseaux.mjs <v4> <v6>`. « VPN » est déduit du nom de l'opérateur : un indice, jamais une preuve.

## Une compétence non validée n'est pas utilisée

Une compétence associe un domaine et une méthode. Les deux doivent être validés au registre (`PUBLIEE`), sinon son contenu n'est pas donné au modèle et elle n'est pas comptée comme utilisée (`_shared/competences_validees.ts`). Le sujet reste reconnu : une démarche garde sa recherche de source officielle. Sur un sujet sensible, Aura reçoit une consigne de prudence à la place.

Une validation donnée dans la console prend effet en cinq minutes environ, sans mise en ligne. Si le registre est illisible, la dernière lecture reste valable ; sans aucune lecture, les sujets sensibles sont retenus. Une fiche écrite entièrement à la main dans la console n'est pas au registre et reste la décision de l'administrateur.
