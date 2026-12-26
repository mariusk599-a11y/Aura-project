-- 062 — Droits d'écriture réduits au nécessaire (seconde barrière, en plus des règles par ligne déjà en place).
-- Aucune donnée n'est modifiée ni supprimée. Le serveur (service_role) garde tous ses droits.

-- Un visiteur sans session n'écrit nulle part.
revoke insert, update, delete, truncate on all tables in schema public from anon;
-- Vider une table entière n'est jamais une action d'utilisateur.
revoke truncate on all tables in schema public from authenticated;

-- Paiements, crédits, abonnements, réglages, compteurs, journal, bibliothèque : écrits par le serveur seul.
do $$
declare t text;
begin
  foreach t in array array['payments','credit_ledger','subscriptions','plans','daily_usage','app_settings','admin_log','ai_models',
    'rate_events','rate_hits','safety_events','unanswered_queries','search_cache','library_queue','knowledge_sources','knowledge_chunks',
    'news_feeds','news_items','messages','message_sources','file_chunks'] loop
    if to_regclass('public.' || t) is not null then
      execute format('revoke insert, update, delete on public.%I from authenticated', t);
    end if;
  end loop;
end $$;
-- Le profil est créé par le serveur ; la personne ne change que ses préférences (droits par colonne, inchangés). Le rôle reste hors de portée.
revoke insert, delete on public.profiles from authenticated;
revoke insert on public.conversations from authenticated;
revoke insert, update on public.files from authenticated;
revoke update, delete on public.document_versions from authenticated;

-- Versions de documents : le déclencheur vérifie déjà le propriétaire ; la règle le vérifie aussi.
drop policy if exists document_versions_add on public.document_versions;
create policy document_versions_add on public.document_versions for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.documents d where d.id = document_id and d.user_id = (select auth.uid())));

-- Les prochaines tables ne seront plus ouvertes en écriture par défaut.
alter default privileges in schema public revoke insert, update, delete, truncate on tables from anon, authenticated;
