# Examen de nuit

Chaque nuit à 2 h 47 (heure universelle), `aura-examen` pose dix questions à Aura comme un visiteur, puis note les réponses avec des règles fixes, sans IA.

- **Questions** : neuf matières de l'examen complet (`eval/matieres.mjs`) et une démarche locale. Trois séries se suivent ; une note se compare toujours à la dernière sur la même série.
- **Code** : pas noté ici, car il faudrait exécuter sur le serveur un programme écrit par une IA. Il reste dans `node eval/examen.mjs`.
- **Non notée** : réponse absente, ou sans IA parce que les quotas sont vides. Ce n'est pas une faute.
- **Déroulement** : deux questions par minute (tâche `aura-examen-suite`), environ cinq minutes, une dizaine de réponses et quelques recherches web du quota.
- **Traces** : un compte invité par passage, effacé aussitôt avec ses conversations. Les résultats restent un an dans `examens`, lisibles par la console seulement. Ils ne servent jamais à l'entraînement.
- **Lancer à la main** : console → « Examen de nuit », trois fois par 24 heures au plus.
- **Arrêter** : `select cron.unschedule('aura-examen');`
