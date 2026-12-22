# Nourrir Aura de sources libres, légalement

## Deux chemins

| Chemin | Pour quoi | Commande |
|---|---|---|
| **Serveur Supabase** (recommandé) | Wikipédia, Wikisource, Wikiversité (`wikiversity`) et Wikilivres (`wikibooks`) : téléchargés par le serveur, une file d'attente au rythme de 4 pages par minute | SQL : `select aura_library_request('fr', array['Titre exact'], 'autre', 'wikisource');` |
| **Script local** | Toute source ouverte listée dans `sources/sources-libres.json` (pages web, Wikisource, Wikipédia) | `node scripts/sources-libres.mjs` → `raw-sources/` + `raw-sources/manifest.csv` |

Le chemin serveur contourne les limites de débit que Wikimedia applique à certaines adresses partagées : c'est le serveur
d'Aura, pas votre ordinateur, qui télécharge. Les textes de Wikipédia sont publiés directement (licence CC BY-SA, déjà
encadrés) ; ceux de Wikisource entrent **en brouillon** : relisez-les dans la console (Base de connaissances) avant de publier.

## Règles appliquées automatiquement

- **Licences acceptées** : domaine public, CC0, CC BY, CC BY-SA (citer l'auteur et la source). Refusées : CC BY-NC
  (usage non commercial seulement — c'est le cas des aide-mémoire de l'OMS), « tous droits réservés », licence absente.
- **Sobriété** : une requête toutes les 3 secondes au plus, nouvelle tentative après un refus 429 en respectant le délai
  demandé ; pour une page web, `robots.txt` est respecté.
- **Nettoyage** : HTML retiré, titres en `##`, appels de note supprimés ; e-mails et téléphones remplacés par `[retiré]`.
- **Rejet** d'un texte contenant une clé ou un jeton, des instructions cachées (« ignore les instructions… », balises
  système) ou trop peu de texte lisible (PDF scanné).
- **Statut** : tout entre en `draft` ; seule une relecture humaine le fait passer en `published`.

## Source de repli

Une entrée peut avoir un champ `repli` (adresse de secours) utilisé si la source principale échoue (403, délai, page déplacée).
Le repli doit porter **sa propre licence**, vérifiée comme la principale : un repli sous licence non autorisée est refusé.
Le récapitulatif indique « source principale indisponible : repli utilisé », et le fichier reste en brouillon.

## Licences vérifiées (propositions reçues)

| Site | Licence réelle | Décision |
|---|---|---|
| un.org / ohchr.org — Déclaration universelle | Texte des Nations unies, reproduction libre | accepté (domaine public, avec attribution) |
| who.int, iris.who.int (OMS) | CC BY-NC-SA 3.0 IGO | refusé : non commercial |
| cdc.gov | Œuvre du gouvernement fédéral américain : domaine public | accepté (textes en anglais) |
| ecdc.europa.eu | Reproduction autorisée avec mention, pas de licence libre | à importer à la main après vérification |
| openstax.org (livres) | CC BY 4.0 (la page « subjects » n'est qu'un index) | accepté, chapitre par chapitre (en anglais) |
| ocw.mit.edu | CC BY-NC-SA | refusé : non commercial |
| hal.science | Licence propre à chaque document | au cas par cas |
| data.worldbank.org | CC BY 4.0 | accepté (données) |
| data.imf.org | Conditions propres au FMI | refusé par défaut |
| wikidata.org | CC0 | accepté |
| eur-lex.europa.eu | Réutilisation autorisée (décision 2011/833/UE), pas une licence CC | à importer à la main avec mention |

## Liste de vérification d'une licence

- [ ] La page porte une mention claire : « domaine public », « CC0 », « CC BY » ou « CC BY-SA ».
- [ ] Pas de mention « NC » (non commercial) ni « ND » (pas de modification).
- [ ] Auteur et adresse de la source notés dans le fichier (le script le fait).
- [ ] Projet Gutenberg : textes du domaine public, mais téléchargement automatique interdit sur le site principal ;
      télécharger un livre à la main, puis l'importer dans la console avec la licence « domaine public ».
- [ ] Gallica (BnF) : réutilisation non commerciale libre, commerciale soumise à licence : à n'importer qu'après accord.
- [ ] arXiv : chaque article a sa licence ; seules les prépublications en CC BY ou CC0 sont acceptées.

## Jeu d'entraînement du modèle « aura »

`node scripts/build-chatml-dataset.mjs` → `datasets/aura-chatml.jsonl`, à partir des seules sources **publiées**
(fiches de `knowledge/` et `raw-sources/` au statut `published`), au format réel d'Aura (extraits balisés, réponse citée [1]),
plus des exemples de comportement écrits à la main (identité, abstention, refus, instruction cachée ignorée, détresse).
À relire avant tout entraînement.

Tests : `node tests/sources-libres.test.mjs` (sans réseau).

## Mathématiques et physique (propositions reçues, licences vérifiées)

| Source | Licence réelle | Décision |
|---|---|---|
| Wikiversité, Wikilivres | CC BY-SA 4.0 | accepté, importé par le serveur, en brouillon |
| Sésamath (manuels collège-lycée) | CC BY-SA pour la plupart des manuels | accepté : télécharger le PDF du manuel, l'importer dans la console avec « licence ouverte » |
| OpenStax (Calculus, Physics…) | CC BY 4.0 | accepté, chapitre par chapitre (en anglais) |
| Open Textbook Library | licence propre à chaque livre | au cas par cas (CC BY / BY-SA seulement) |
| HAL | licence propre à chaque document | au cas par cas |
| Exo7 | CC BY-NC-SA | refusé : non commercial |
| MIT OpenCourseWare | CC BY-NC-SA | refusé : non commercial |
| Paul's Online Math Notes | tous droits réservés | refusé |
| Feynman Lectures (Caltech) | tous droits réservés (lecture libre en ligne seulement) | refusé |
| CultureSciences-Physique (ENS) | droits de l'ENS, pas de licence libre | refusé sans accord |

Limite connue : la version texte de Wikiversité et Wikilivres aplatit les formules (« sin(3x²+2) » devient « sin(3x2+2) »).
Relisez les formules dans le brouillon avant de publier ; une version qui conserve le LaTeX est à faire.

Exemple : `select aura_library_request('fr', array['Dynamique/Lois de Newton'], 'education', 'wikiversity');`

## Grande bibliothèque encyclopédique (décembre 2026)
Les 1 000 articles de la liste Wikimédia « List of articles every Wikipedia should have » (sciences, histoire, arts,
personnalités, géographie, religions, techniques…) ont été retrouvés en français via Wikidata et mis dans la file de la
bibliothèque : 965 nouveaux articles, importés automatiquement par le serveur (4 par minute), publiés d'office (Wikipédia,
CC BY-SA), limités à 20 000 caractères chacun pour tenir dans l'offre gratuite de la base. Les vecteurs de sens sont
calculés au fur et à mesure (tâche « aura-vecteurs », Cloudflare).

## Religions, spiritualités, sociétés secrètes (décembre 2026)
Environ 500 articles Wikipédia en file d'import : grandes religions et leurs branches, nouveaux mouvements religieux et groupes
qualifiés de sectaires, franc-maçonnerie et obédiences du monde, Rose-Croix, ésotérisme, occultisme, sociétés secrètes.
Titres tirés des articles « Nouveau mouvement religieux », « Société secrète », « Liste d'obédiences maçonniques », « Rose-Croix »,
« Ésotérisme », « Franc-maçonnerie », « Religion » et de la catégorie « Société secrète ou fraternité », filtrés par thème.
Wikipédia rédige ces sujets de façon neutre et sourcée ; Aura les présente comme tels, sans prendre parti.

## Place disque
Migration 027 : vecteurs de sens en demi-précision (halfvec) et articles encyclopédiques limités à 10 passages (12 000 caractères) :
la base est passée de 203 Mo à 117 Mo ; capacité gratuite 500 Mo.

## Premières fiches officielles : Union européenne (décembre 2026)
Six fiches rédigées à partir du portail « L'Europe est à vous » (europa.eu/youreurope, Commission européenne ; réutilisation
autorisée avec mention de la source, CC BY 4.0, sans laisser croire à un soutien de l'UE). Confiance 5, juridiction « UE »,
à revérifier tous les 6 mois (champ « Expire »), créées en brouillon pour relecture :
voyager dans l'UE (citoyens européens) ; entrer dans l'espace Schengen (passeport et visa, ressortissants hors UE) ;
soins à l'étranger et CEAM ; travailler dans un autre pays de l'UE ; séjour de plus de 3 mois des travailleurs ;
études à l'université dans un autre pays de l'UE.

## Union européenne complète et pays du monde (décembre 2026)
- 149 pages supplémentaires du portail « L'Europe est à vous » importées automatiquement (voyages, travail et retraite,
  véhicules, séjour, éducation, santé, famille, consommation) : 155 fiches officielles UE au total, publiées, confiance 5,
  revérification à 6 mois. Pages « Brexit » exclues (situation particulière).
- Articles Wikipédia des 197 États souverains (liste Wikidata) : 149 manquants mis en file.
- Démarches nationales hors UE : la recherche web vise d'abord les sites officiels des gouvernements.
