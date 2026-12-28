# Aura juge ses sources

Fichier : `_shared/jugement.ts`. Aucun modèle n'est appelé. Les contrôles déjà présents restent : tri par pertinence, fidélité aux sources, liens vérifiés, numéros inventés retirés.

| | Ce que fait Aura | Limite |
|---|---|---|
| 1 | Reconnaît ce qui a pu changer : prix, loi, âge légal, tarif, date limite, titulaire, version | Liste de mots, en français surtout |
| 2 | Place l'organisme officiel devant, sans jeter les autres | Les organismes connus sont dans `modeles.ts` |
| 3 | Ouvre jusqu'à deux pages et garde le passage utile, pour ce qui change et les démarches | Pas à l'oral ; un site peut refuser |
| 4 | Repère les textes recopiés : ils ne comptent que pour une source | Un article réécrit avec d'autres mots n'est pas reconnu |
| 5 | Regarde la date et le site qui donne un avis sur lui-même | Date parfois absente |
| 6 | Vérifie que chaque chiffre cité est dans la source dont il porte le numéro, et corrige le numéro | Ne prouve pas que la source dit vrai |
| 7 | Dit en une phrase quand l'information vient de sources anciennes ou peu sûres | En français |

**Journal.** `aura-sources` et `aura-citations` : des nombres seulement, jamais le texte.
**Tests.** `tests/jugement_test.ts` et « sources » dans `tests/applications_test.ts`, avec un moteur de recherche et un modèle simulés.

## Classement de A à E
Fichier : `_shared/classement.ts`. Des règles fixes, sans modèle.

| | Exemples | Ce qu'Aura en fait |
|---|---|---|
| A | Organisme officiel, dans son domaine et son pays | Passe devant |
| B | Université, revue, ouvrage de référence, site de l'organisme dont on parle | Très utile, selon le sujet |
| C | Média reconnu, encyclopédie, organisme hors de son domaine ou d'un autre pays | À recouper |
| D | Site non évalué, blog, forum, réseau social | Un indice ; réseaux sociaux et forums sont dits non vérifiés |
| E | Promesse d'argent, parodie, adresse sans nom | Jamais donné au modèle, même seul |

Un site inconnu est « non évalué » : cela ne veut pas dire mauvais. Les listes se complètent dans le fichier. Un site trompeur dont le nom ne trahit rien reste en D.

**Nom mal écrit.** Si presque rien ne porte le nom demandé, une seconde recherche est faite dans le pays de la personne. Une orthographe voisine (une lettre de différence), lue dans deux résultats au moins, est proposée à la personne. Pas à l'oral.

## Suivi des preuves
Fichiers : `_shared/preuves.ts`, migration `077_preuves.sql`, console « À améliorer » → « Voir la conversation ». Chaque page est citée, donnée à Aura sans être citée, ou écartée avec un motif. La console indique à quelle étape chercher la cause ; elle ne dit pas si la réponse est juste.
Aucun mot de la conversation n'est enregistré. Effacé avec le message, sinon après 90 jours. Lecture réservée au serveur.

## Comprendre avant de consulter
La logique d'une situation (« pourquoi l'âge dépend de l'année de naissance ? ») s'explique par le raisonnement d'Aura, sans recherche ni renvoi à un site officiel (`seComprend`). Un chiffre exact qui change avec la loi ou l'année, une valeur du moment, ou une demande de sources de la personne se vérifie toujours. La réserve « site officiel » n'apparaît que si la réponse donne des chiffres.

## La réponse est-elle d'accord avec les sources ?

`_shared/accord.ts` relit la réponse sans appeler de modèle, quand la question attend une date, un prix, un nombre ou un nom :

| Panne | Ce qu'Aura fait |
| --- | --- |
| Elle dit « je n'ai pas trouvé » alors qu'une page lue le dit | Une seule reprise courte, gardée si la valeur vient bien de la page citée |
| Elle répond à côté de la question | Même reprise |
| Deux pages donnent deux années différentes | Les deux sont dites, sauf si une source sûre (A ou B) tranche |

Si la reprise échoue ou si la réserve est vide, la phrase de la source est montrée telle quelle. Une bonne réponse ne coûte aucun appel de plus. Limites : réponses en français, à l'écrit, avec recherche sur internet. Tests : `accord_test.ts`.

## La méthode de recherche (`methode_recherche.ts`)

La même pour tous les sujets, à l'écrit, sans appel de modèle :

1. **Mots** : la question seule si elle se suffit ; sinon le sujet du fil. Un nouveau sujet n'est plus mélangé au précédent.
2. **À côté ?** : si moins de deux pages parlent du sujet, une seule autre recherche, formulée autrement. Les pages sans rapport sont écartées.
3. **Lire** : trois pages ouvertes au plus, trois secondes chacune, en même temps. Les extraits sont pris là où la page répond.
4. **Comparer** : les valeurs lues dans plusieurs sources indépendantes sont signalées au modèle. Le sens aussi (`comparer_sources.ts`) : négations, mots contraires, noms et mesures différents sont mis face à face, deux oppositions et deux accords au plus. Le modèle vérifie que l'opposition est réelle avant d'en parler.
5. **Répondre** avec les sources, ou dire ce qui manque.

Limites : la lecture d'un PDF reste exclue ; la comparaison du sens repère les oppositions nettes, pas les nuances ; les synonymes courants (français et anglais) sont reconnus, les autres non ; un site qui refuse la lecture automatique n'est pas contourné.

## L'expérience de recherche (`experience.ts`, migration 081)

Chaque recherche laisse une trace par site : page lue, page refusée, page citée. À la recherche suivante, un site qui refuse toujours la lecture n'est plus ouvert et, à classement égal, celui dont les pages servent le plus passe devant. L'expérience ne change jamais le classement A à E et s'efface après 60 jours. Limites : à l'écrit seulement ; être souvent cité ne prouve pas qu'un site dit vrai.
