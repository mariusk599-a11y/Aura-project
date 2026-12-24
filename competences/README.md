# Compétences d'Aura

16 813 fiches de méthode qu’Aura ouvre selon la demande : 412 domaines croisés avec les 40 à 43 méthodes de leur famille (métiers, études, administration, création, vie quotidienne). Les fiches sont composées à la demande à partir de ce savoir ; elles ne sont pas rédigées une par une.

- `donnees.py`, `donnees_plus.py`, `donnees_expert.py`, `donnees_complement.py` : règles, pièges et limites de chaque domaine ; étapes de chaque méthode. `donnees_mots.py` : mots courants qui déclenchent un domaine.
- `generer.py` : contrôle les 16 813 fiches et écrit `supabase/functions/_shared/competences_donnees.ts`, intégré au serveur (prêt au démarrage, même sans la base). `--verifier` contrôle sans écrire.
- Choix de la fiche : `supabase/functions/_shared/competences.ts`. Le domaine et la méthode doivent être reconnus ; un bavardage ou une question de culture n’ouvre rien.
- Console, onglet « Compétences » : modifier, désactiver, ajouter, rétablir, essayer une phrase sans appeler l’IA, voir l’usage et les fiches à améliorer. Seuls ces changements sont en base.

Tests, sans appel à l’IA : `python3 -m pytest -q competences/tests` et `supabase/functions/tests` (examen de choix dans `demandes_competences.ts`).
