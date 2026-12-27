# Suivi des réponses et quotas

## Suivi des réponses (console, « À améliorer »)
- Une réponse est à revoir quand la personne met un avis négatif, la conteste dans le message suivant, qu'elle est interrompue, dépasse 20 secondes, ou qu'Aura dit ne pas savoir.
- « Voir dans la conversation » montre sa place exacte. L'administrateur lit ses propres conversations en entier ; pour les autres comptes, seulement l'échange que la personne a noté (ouverture inscrite au journal). Le reste n'est que des nombres.
- Une correction (`aura_corrections`) s'applique à toute question semblable, dans n'importe quelle conversation : choix dans `_shared/corrections.ts`, consigne jointe au message dans `aura-fiches`. Au moindre doute, aucune correction n'est appliquée. Les réponses de détresse et de refus ne sont jamais modifiées.
- Migration : `057_suivi_reponses.sql` (tables et fonctions réservées au serveur).

## Quotas (console, « Réglages »)
- Réglage `app_settings.quotas` : `minute` et, par service, `free`, `premium`, `site`. Sans réglage, les valeurs de `_shared/premium.ts` s'appliquent.
- La limite de la personne est comptée d'abord : au-delà, elle n'entame plus la part des autres.
- À 80 %, la personne voit ce qu'il lui reste. À 80 % de la limite du site, l'administrateur reçoit un e-mail, un seul par service et par jour.
- La console ne montre que des nombres, jamais qui consomme. Les compteurs repartent à minuit (temps universel).

## Comportement d'Aura (console, « Réglages »)
- Réglage `app_settings.comportement` : créativité, longueur, consignes de fond (800 caractères). Sans réglage, rien ne change.
- Santé, démarches, raisonnement et code ne dépassent jamais la créativité habituelle. La longueur est une consigne, jamais une coupure.
- Les consignes s'ajoutent aux règles d'Aura sans les remplacer.

## Plafond du mois et budgets (migration 073)

- **Plafond du mois** : console → « Réglages » → « Plafond du mois ». Éteint tant que l'administrateur ne l'allume pas. Il compte ensemble les questions écrites et orales (`usages_mois`, une ligne par personne et par mois, sans aucun texte, effacée après environ trois mois). Au plafond, la personne est prévenue et passe aux réponses plus légères ; l'administrateur reçoit un e-mail à 80 % du plafond du site. Une panne de ce compteur ne prive personne de réponse.
- **Services payants** : il faut une clé, un modèle, un prix, `PAYANT_BUDGET_JOUR` **et** `PAYANT_BUDGET_MOIS`. Un seul manque, ou une dépense impossible à lire, et rien de payant n'est appelé. La dépense est relevée après chaque appel : des appels simultanés peuvent dépasser légèrement un budget, il faut donc aussi fixer une limite chez le fournisseur.
- **Texte réutilisé** : les consignes fixes viennent en premier et ce qui change (date, pays) en dernier, pour que le service puisse reconnaître le début. La part réellement réutilisée est relevée (`en_cache`) et affichée dans « Mesures des modèles ».
