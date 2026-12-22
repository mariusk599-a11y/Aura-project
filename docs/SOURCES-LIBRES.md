# Nourrir Aura de sources libres, légalement

## Deux chemins

| Chemin | Pour quoi | Commande |
|---|---|---|
| **Serveur Supabase** (recommandé) | Wikipédia et Wikisource : téléchargés par le serveur, une file d'attente au rythme de 4 pages par minute | SQL : `select aura_library_request('fr', array['Titre exact'], 'autre', 'wikisource');` |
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
