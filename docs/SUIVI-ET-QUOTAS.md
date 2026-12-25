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
