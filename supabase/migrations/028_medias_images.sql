-- AURA — images créées par Aura, rangées dans l'espace privé de chaque personne (aura-files/<user_id>/images/…).
update storage.buckets set allowed_mime_types = array(select distinct unnest(coalesce(allowed_mime_types, '{}') || array['image/jpeg', 'image/png']))
where id = 'aura-files';
