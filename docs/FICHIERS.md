# Donner un vrai fichier dans la conversation

- `_shared/fichiers.ts` reconnaît la demande (« mets ça en version word », fautes comprises, « génère le document », « ? » après une demande restée sans fichier).
- **Document déjà rédigé** : il est isolé (sans introduction, conseils ni question) et donné tout de suite, sans appel d'IA.
- **Document à écrire ou à modifier** : le modèle reçoit le document entier et répond dans un bloc ` ```fichier ` (`format | titre`, puis le texte). Un bloc oublié ou incomplet est réparé.
- L'application affiche le document avec ses boutons Word, PDF ou Excel ; le fichier est fabriqué sur l'appareil.
- **« Mon CV » dans une nouvelle conversation** : le dernier document complet de ce type est repris dans les autres conversations de la même personne (réglage mémoire respecté). Sinon il est demandé ; un modèle vide n'est jamais remis.
- **« Le fichier est vide / incomplet »** : le fichier est refait.
- **Suite de conversation** (« c'est quoi le souci ? ») : aucune recherche, Aura relit les derniers échanges.
- **Dictionnaire** : les sites de définitions et d'orthographe ne servent que si le sens d'un mot est demandé.

Tests : `supabase/functions/tests/fichiers_test.ts`, `tests/fichier.test.cjs`.

## Règles de livraison

- **Mémoire** : CV, lettre, contrat, rapport, budget, planning… déjà rédigés servent dans toutes les conversations de la même personne, pour un fichier comme pour une amélioration.
- **Méthode** : chaque type de document a son ordre de rubriques (`GENRES`).
- **Contrôle** (`defautsFichier`) : vide, trop court, trop de passages à compléter, rubriques vides ou sans structure → une seule reprise. Si le document reste incomplet, aucun fichier n'est remis : les renseignements manquants sont demandés.

## Modèles et plusieurs documents

- « Modèle de CV anonyme » : tout est rédigé pour le métier, les champs personnels restent entre crochets et apparaissent en jaune (écran, Word, PDF).
- « Un CV et une lettre » : un fichier par document, trois au plus par réponse.
- Mise en page soignée : `versDocx(texte, true)`, `versPdf(texte, titre, true)`.

## Modèles de CV et version refusée (26/12/2026)
- Un CV propose trois modèles sous son titre : **Moderne** (deux colonnes), **Sobre**, **Élégant**. L'aperçu, le Word et le PDF suivent le modèle choisi (`STYLES_CV`, `colonnesCv` dans `web/src/creer/documents.js`).
- « Une autre version », « ce n'est pas un vrai modèle », « ça ne me plaît pas » (`demandeRefaire`) : un nouveau fichier est livré. « Mon CV » : le vrai CV est repris des autres conversations ; sinon un modèle rédigé pour le métier.
- Une phrase d'excuse ou un conseil resté dans le document bloque la livraison.
- Suite de conversation : « envoie-le-moi » après une promesse d'Aura, « en version français » et « version ordinateur » après un fichier donnent un fichier (`suiteFichier`).

## Modifier un message envoyé
Le crayon à côté d'un message l'ouvre sur place. À l'envoi, `modifie {texte, rang}` part avec la question ; `retirerDepuis` (`store.ts`) met l'ancien message et sa suite à l'état « streaming », ignoré par la lecture et l'affichage. Rien n'est effacé de la base. Test : `tests/modifier.test.cjs`.

## Bon sens (26/12/2026)
- Un document envoyé plus tôt dans la conversation sert de base au fichier demandé.
- « Tu te souviens ? », « mes coordonnées » : le document connu est donné au modèle, qui ne redemande rien (`parleDeCeQuiEstConnu`, réglage « mémoire » respecté).
- `nomsExacts` : un nom en capitales déformé d'une lettre par la réécriture reprend son orthographe d'origine. Au-delà d'une lettre, rien n'est corrigé.
- Document envoyé : son texte (40 000 caractères au plus, pas le fichier d'origine) est gardé dans `pieces_jointes` (migration 061), lisible et effaçable par son seul propriétaire, écrit par le serveur. Rechargé avec la conversation, réutilisé ailleurs (« mon CV »). Rien n'est gardé si « Se souvenir de mes conversations » est coupé. Aucun effacement automatique, sauf comptes invités. Test : `tests/pieces.test.cjs`, `tests/db.test.mjs`.
- « Envoie-le-moi » après un document écrit en texte le convertit en fichier (demande de fusion n° 1).
- `faitsPerdus` : un nom, un contact ou une année perdus ou inventés par la réécriture déclenchent une seule reprise avant livraison.
