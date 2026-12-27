-- Rien ne s'accroche à ce qui appartient à une autre personne. Règles ajoutées aux règles existantes, qui ne changent pas.
-- Sans elles, un compte connaissant le numéro d'une réponse pouvait y poser son avis et empêcher son propriétaire de donner le sien.
do $$
declare r record;
begin
  for r in select * from (values
    ('feedback', 'message_id', 'messages'),
    ('job_applications', 'offer_id', 'job_offers'),
    ('documents', 'conversation_id', 'conversations'),
    ('reminders', 'conversation_id', 'conversations')) v(t, lien, cible) loop
    execute format('drop policy if exists %I on public.%I', r.t || '_lien_ajout', r.t);
    execute format('drop policy if exists %I on public.%I', r.t || '_lien_change', r.t);
    execute format('create policy %I on public.%I as restrictive for insert to authenticated with check (%I is null or exists (select 1 from public.%I c where c.id = %I.%I and c.user_id = (select auth.uid())))', r.t || '_lien_ajout', r.t, r.lien, r.cible, r.t, r.lien);
    execute format('create policy %I on public.%I as restrictive for update to authenticated using (true) with check (%I is null or exists (select 1 from public.%I c where c.id = %I.%I and c.user_id = (select auth.uid())))', r.t || '_lien_change', r.t, r.lien, r.cible, r.t, r.lien);
  end loop;
end $$;
