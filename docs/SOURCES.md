# Sources qui valident une compétence

**Règle** : uniquement des organismes reconnus, les plus fiables de leur domaine (institution publique, norme officielle, université, documentation de l'éditeur). Ni encyclopédie ouverte, ni blog, ni site commercial sans autorité dans le domaine. La liste est dans `supabase/functions/_shared/sources_pilote.ts` (lots 2 à 4 : `sources_lot2.ts`, `sources_lot3.ts`, `sources_lot4.ts`) ; un test refuse tout autre site.

1. Trouver la page, recopier **mot pour mot** la phrase qui appuie la fiche, écrire quelle règle elle confirme (et rien de plus).
2. `node scripts/verifier-sources.mjs` relit chaque page et cherche la phrase.
3. Une personne lit la fiche et la source dans la console (*Compétences → Fiches à valider*) et donne son avis. Une IA ne signe jamais de sa propre initiative : si l'administrateur dit dans la conversation qu'il a lu un lot et demande de l'enregistrer, l'avis est noté à son nom avec cette précision (lot pilote, 24/12/2026).
4. Risque élevé (santé, droit, argent, sécurité) : l'avis doit venir d'une personne du métier.

Une source appuie une partie de la fiche, pas toujours toute la fiche. Si le texte d'une fiche change, sa source et son avis ne comptent plus : elle repasse en validation. Les pages d'OpenStax sont en CC BY-NC-SA : on cite une phrase, on ne les importe pas dans la bibliothèque.

Le lot 4 (démarches surtout) cite Service Public, le site officiel de l'État français, en Licence Ouverte 2.0. Ces phrases décrivent la règle **en France** : elles appuient la méthode de la fiche, pas la règle d'un autre pays. Les fiches à risque modéré peuvent être validées par l'administrateur ; celles à risque élevé, jamais.
