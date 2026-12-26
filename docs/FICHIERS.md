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
