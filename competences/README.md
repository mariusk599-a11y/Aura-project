# Compétences d'Aura

6 000 fiches de méthode qu’Aura ouvre selon la demande : 200 domaines croisés avec les 30 méthodes de leur famille (métiers, études, administration, création, vie quotidienne). Chaque fiche finit par un contrôle à faire avant de répondre.

- `donnees.py` et `donnees_plus.py` : le savoir (règles, pièges et limites de chaque domaine ; étapes de chaque méthode). Ce sont les fichiers à modifier.
- `generer.py` : assemble et contrôle les fiches dans `competences.json`. `--verifier` contrôle sans écrire.
- Choix de la fiche : `supabase/functions/_shared/competences.ts`. Le domaine et la méthode doivent être reconnus ; un bavardage ou une question de culture n'ouvre rien.
- Mise en base : `aura_competences_importer(jsonb)` (migration 042). Les fiches modifiées dans la console ne sont jamais écrasées.

Tests : `python3 -m pytest -q competences/tests` et la suite du serveur.
