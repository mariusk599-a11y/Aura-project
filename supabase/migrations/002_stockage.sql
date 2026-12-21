-- AURA — compartiment privé pour les fichiers des utilisateurs.
-- Chemin imposé : <user_id>/<file_id>/<nom>. Taille ≤ 10 Mo. Types texte, PDF et Word uniquement.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('aura-files', 'aura-files', false, 10485760, array[
  'text/plain', 'text/markdown', 'text/csv', 'application/json', 'text/html',
  'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy aura_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'aura-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy aura_files_select on storage.objects for select to authenticated
  using (bucket_id = 'aura-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy aura_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'aura-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
