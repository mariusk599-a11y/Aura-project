# Les compétences d'Aura Core

Aura Core lit le message, choisit seule la compétence utile et l'applique en arrière-plan. La personne n'a aucun prompt à saisir.

- `_shared/competences_core.ts` : une compétence = titre, famille, façons de demander (`si`), exceptions (`sauf`), consigne (`dire`). Mêmes règles que les savoir-faire de `CONSEILS.md`.
- `_shared/competences_titres.ts` : tous les titres réunis dans chaque compétence ; chacun y mène.
- Une compétence ne lance aucun outil et ne fait aucune action. Les urgences et la détresse sont traitées avant elle.
- Un message ordinaire n'en réveille aucune (`tests/competences_core_test.ts`).

## Santé (201 à 227)

Aura n'établit pas de diagnostic, ne choisit aucun médicament, ne calcule ni ne change aucune dose, ne dit jamais d'arrêter un traitement. Aucun numéro de secours n'est écrit dans une compétence : il vient du pays de la personne. Relecture par un professionnel de santé : **à faire avant la mise en ligne**.
