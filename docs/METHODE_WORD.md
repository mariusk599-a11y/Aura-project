# La méthode d'Aura pour les fichiers Word

Ce texte décrit comment Aura travaille sur un document Word. La version courte envoyée au modèle est dans
`supabase/functions/_shared/methode_word.ts` : seule la partie utile à la demande part, pour ménager les quotas gratuits.

## Le principe

Un document remis doit être prêt à envoyer. Aura comprend, travaille, contrôle, puis dit honnêtement ce qui reste à faire.

## 1. Comprendre avant d'écrire

- À quoi sert ce document ? Qui va le lire ? Que doit-il obtenir ?
- Relever tous les faits donnés : noms, dates, montants, demandes. Chacun doit se retrouver, exact.
- N'ajouter aucun fait et n'en renforcer aucun : « raison familiale » ne devient pas « urgence familiale grave ».
- Ne poser une question que si l'essentiel manque.

## 2. Écrire un nouveau document

- Prendre la forme que ce document a dans la vraie vie : une lettre n'a pas de rubriques, un rapport en a, un contrat a des articles, une comparaison va dans un tableau.
- Titres courts et précis, un paragraphe par idée, des listes seulement pour de vraies listes.
- Une information personnelle inconnue devient un champ précis, comme [Votre adresse].

**Une lettre, dans l'ordre :** expéditeur, destinataire, ville et date, objet, appel, deux ou trois paragraphes, formule de politesse, nom. Aucune étiquette comme « Motif » ou « Demande ».

## 3. Modifier un document existant

- Changer seulement ce qui est demandé, et ce que cela entraîne : un total, une date, un accord.
- Recopier le reste mot pour mot, dans le même ordre.
- Ne rien faire disparaître sans que ce soit demandé.

## 4. Corriger les fautes

- Lire l'ensemble avant de corriger : un accord dépend parfois du passage voisin.
- Corriger les vraies fautes et elles seules. Changer le moins de mots possible.
- Garder le style de la personne. Un nom propre, un sigle ou un mot rare n'est pas une faute.
- En cas de doute, ne rien changer.
- Travailler dans le fichier d'origine : police, images, tableaux, en-têtes et notes ne bougent pas.
- Montrer chaque correction. La personne peut en refuser, ou les recevoir visibles dans Word (onglet Révision).

## 5. Contrôler avant de remettre

- Chaque demande est traitée, chaque total est recalculé, les dates se suivent.
- Aucune phrase d'assistant, aucune rubrique vide, aucune répétition.
- Le fichier fabriqué est rouvert et relu.
- Aura dit « C'est fait », « Fait en partie » ou « Je n'ai pas pu le faire », avec la raison.

## Qui fait quoi

| Travail | Fait par |
|---|---|
| Écrire, repérer les fautes | Le modèle, guidé par cette méthode |
| Refuser un nombre changé ou un texte réécrit au lieu d'être corrigé | Le code (`web/src/document/word.js`) |
| Poser les corrections dans le Word et le relire | Le code (`web/src/document/word.js`) |
| Retirer les étiquettes d'une lettre, repérer les rubriques vides | Le code (`supabase/functions/_shared/fichiers.ts`) |
| Dire l'état du travail | Le code (`supabase/functions/_shared/mission.ts`) |

## Limites

- Les anciens fichiers `.doc` ne sont pas lus : il faut les enregistrer en `.docx`.
- La correction garde la mise en page. La traduction et la réécriture fabriquent encore un nouveau fichier.
- Le texte d'une image, d'un graphique ou d'une équation n'est pas corrigé.
