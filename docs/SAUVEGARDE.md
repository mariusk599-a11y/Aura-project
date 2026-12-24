# Sauvegarde de la base

`aura-sauvegarde` copie toutes les tables dans l'espace de stockage privé `aura-sauvegardes`, huit pages par appel. Chaque fichier est relu, son empreinte SHA-256 comparée, et chaque ligne essayée dans le type de sa table. Le suivi est dans la table `sauvegardes`.

**Lancer** (éditeur SQL de Supabase) : une première fois avec `{"nouvelle": true}`, puis avec `{}` toutes les 20 secondes jusqu'à ce que `etat` vaille `terminee` (une trentaine d'appels).

```sql
select net.http_post('https://utqjakskdevnowxrqpyw.supabase.co/functions/v1/aura-sauvegarde', '{"nouvelle": true}'::jsonb,
  headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')));
select etat, position, cardinality(tables), erreur from public.sauvegardes order by debut desc limit 1;
```

**Restaurer** : chaque fichier contient une ligne JSON par enregistrement. Pour une table, importer les lignes dans une table provisoire `lignes(l jsonb)`, puis insérer `jsonb_populate_record(null::public.<table>, l)` en citant toutes les colonnes sauf celles calculées par la base (`fts`). Commencer par les tables sans dépendance (`profiles`, `projects`, `conversations`, `knowledge_sources`).

**Limites**
- La copie est dans le même projet Supabase : elle protège d'une erreur, pas de la perte du projet. Pour cela, télécharger le dossier depuis *Storage*. Il contient des données personnelles : ne jamais le mettre dans le dépôt.
- Non copiés : mots de passe et jetons des comptes, secrets, fichiers envoyés par les visiteurs.
- Les tables sont copiées l'une après l'autre : ce qui change pendant la copie peut manquer ou apparaître deux fois. À la restauration, garder une seule ligne par identifiant.
