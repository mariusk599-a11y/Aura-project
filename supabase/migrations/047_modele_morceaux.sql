-- Espace privé où la console dépose le modèle entraîné, morceau par morceau. Aucune règle d'accès : seul le serveur y touche.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('aura-modele', 'aura-modele', false, 1048576, array['application/octet-stream'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
