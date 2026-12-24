# Sauvegarde de la base

`aura-sauvegarde` copie toutes les tables dans l'espace de stockage privé `aura-sauvegardes`, huit pages par appel. Chaque fichier est relu, son empreinte SHA-256 comparée, et chaque ligne essayée dans le type de sa table. Le suivi est dans la table `sauvegardes`.

**Automatique** : chaque dimanche à 2 h 07 (heure d'Abidjan), puis une tâche par minute la continue jusqu'à la fin (une demi-heure environ). Les trois dernières copies terminées sont gardées. Une copie bloquée plus de douze heures est abandonnée, et la santé du système signale toute copie de plus de huit jours.

**À la main** : console → *Tableau de bord* → *Sauvegarde* → « Sauvegarder maintenant ». « Télécharger la copie » contrôle chaque fichier et crée une archive ZIP à garder hors de Supabase.

**Restaurer** : chaque fichier contient une ligne JSON par enregistrement. Pour une table, importer les lignes dans une table provisoire `lignes(l jsonb)`, puis insérer `jsonb_populate_record(null::public.<table>, l)` en citant toutes les colonnes sauf celles calculées par la base (`fts`). Commencer par les tables sans dépendance (`profiles`, `projects`, `conversations`, `knowledge_sources`).

**Limites**
- La copie est dans le même projet Supabase : elle protège d'une erreur, pas de la perte du projet. Pour cela, télécharger l'archive depuis la console et la garder dans un endroit privé. Elle contient des données personnelles : ne jamais la mettre dans le dépôt.
- Non copiés : mots de passe et jetons des comptes, secrets, fichiers envoyés par les visiteurs.
- Les tables sont copiées l'une après l'autre : ce qui change pendant la copie peut manquer ou apparaître deux fois. À la restauration, garder une seule ligne par identifiant.
