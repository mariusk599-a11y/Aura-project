# Test de voix

« Teste ma voix » : Aura dirige, la personne lit 20 phrases, le code compte. Aucun modèle de langage n'est appelé (`_shared/essai_voix.ts`).

1. Aura montre une phrase et le bouton **Lire la phrase**.
2. Le micro s'arrête seul après le silence. Le texte entendu part tel quel, sans relecture.
3. Le code compare mot à mot, donne le compte, puis la phrase suivante s'écoute sans nouveau toucher.
4. À la fin : mots bien entendus, résultat par sujet, et liste de ce qui a été mal entendu.

**Pour que la mesure soit juste**
- La dernière réponse d'Aura aide d'habitude l'écoute à écrire les noms. Ici elle contient la phrase : elle n'est pas transmise.
- Les accents, la ponctuation, les pluriels muets et l'écriture des nombres ne comptent pas.
- Une phrase reconnue à moins d'un quart est relue une fois ; le résultat dit combien l'ont été.

Le son n'est pas gardé. Les journaux ne reçoivent que des nombres. Un résultat vaut pour une voix et un endroit.
