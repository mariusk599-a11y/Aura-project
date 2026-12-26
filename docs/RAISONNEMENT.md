# Aura Reasoning : résoudre les problèmes difficiles

**État initial.** Aura refaisait déjà les calculs écrits et préparait un plan pour les demandes composées. Rien ne contrôlait la conclusion d'une énigme, et plusieurs genres de problèmes n'étaient pas reconnus.

**Solution retenue** (`_shared/resoudre.ts`, sans remplacer l'existant) :

1. **Reconnaître** huit genres sans appeler de modèle : logique, maths, sciences, contradictions, comparaison, planification, technique, critique. Une question courante garde sa réponse rapide.
2. **Donner la méthode** du genre : la réponse d'abord, puis quelques étapes que la personne peut refaire. Ni hésitations ni réflexion interne. Une donnée absente est nommée, jamais devinée.
3. **Prouver** quand c'est possible : équations du premier et du second degré, systèmes de deux équations. Le résultat exact est connu avant la rédaction, puis recherché dans la réponse.
4. **Refaire** une énigme ou un problème avec une autre famille de modèles, qui ne voit pas la première réponse. En désaccord, un arbitre reprend l'énoncé.
5. **Avouer** : si rien n'est départagé, la réponse dit que la conclusion n'est pas confirmée. Une panne du contrôle n'est jamais présentée comme une vérification.

**Coût.** Aucun appel de plus pour une question courante ou une équation juste ; un pour une énigme confirmée ; deux en cas de désaccord. Rien à l'oral ni en mode économie.

**Journal.** `aura-raisonnement` : genre, état (`prouve`, `confirme`, `corrige`, `doute`, `non_controle`) et durée. Jamais le texte.

**Tests.** `tests/resoudre_test.ts` et « raisonnement » dans `tests/applications_test.ts`, avec des modèles simulés.

**Limites.** Deux modèles peuvent se tromper de la même façon : « confirmé » n'est pas « prouvé ». Les équations de degré trois et plus, les inéquations et les démonstrations ne sont pas prouvées. Les genres sont reconnus en français surtout.
