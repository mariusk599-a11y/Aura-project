-- « Aura va jusqu'au résultat » : un objectif suivi étape par étape, et les notifications d'appareil. Ajout seulement.
create table if not exists public.objectifs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  but text not null check (length(but) between 3 and 300),
  echeance text check (length(echeance) <= 80),
  reussi text not null check (length(reussi) between 3 and 300),
  etapes jsonb not null check (jsonb_typeof(etapes) = 'array' and length(etapes::text) <= 12000),
  etat text not null default 'propose' check (etat in ('propose', 'actif', 'atteint', 'arrete')),
  created_at timestamptz not null default now(),
  modifie timestamptz not null default now()
);
create index if not exists objectifs_user_idx on public.objectifs (user_id, created_at desc);
create index if not exists objectifs_conversation_idx on public.objectifs (conversation_id);
-- Un seul objectif suivi à la fois, même si deux appuis arrivent ensemble.
create unique index if not exists objectifs_un_actif_idx on public.objectifs (user_id) where etat = 'actif';
alter table public.objectifs enable row level security;
revoke all on public.objectifs from public, anon, authenticated;
grant select, insert, update on public.objectifs to service_role;

-- Appareils à prévenir : seulement l'adresse donnée par le navigateur. Aucun contenu n'est envoyé dans une notification.
create table if not exists public.appareils (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  adresse text not null unique check (length(adresse) <= 1000 and adresse ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|web\.push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'),
  created_at timestamptz not null default now()
);
create index if not exists appareils_user_idx on public.appareils (user_id);
alter table public.appareils enable row level security;
revoke all on public.appareils from public, anon, authenticated;
grant select, delete on public.appareils to service_role;

/* Un appareil n'est prévenu que pour le dernier compte qui l'a demandé ; cinq appareils par compte. */
create or replace function public.aura_appareil_poser(p_adresse text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare moi uuid := auth.uid();
begin
  if moi is null then raise exception 'Connexion requise.'; end if;
  delete from public.appareils where adresse = p_adresse;
  insert into public.appareils (user_id, adresse) values (moi, p_adresse);
  delete from public.appareils where user_id = moi and id not in (select id from public.appareils where user_id = moi order by created_at desc, id limit 5);
end $$;
create or replace function public.aura_appareil_retirer(p_adresse text) returns void
language sql security definer set search_path = public, pg_temp as $$ delete from public.appareils where adresse = p_adresse and user_id = auth.uid(); $$;
revoke all on function public.aura_appareil_poser(text), public.aura_appareil_retirer(text) from public, anon;
grant execute on function public.aura_appareil_poser(text), public.aura_appareil_retirer(text) to authenticated;

/* Clé qui signe les notifications : créée par le serveur une seule fois, gardée dans Vault, jamais montrée. */
create or replace function public.aura_push_cle(p_cle jsonb default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v text;
begin
  perform pg_advisory_xact_lock(hashtext('push_cle'));
  select decrypted_secret into v from vault.decrypted_secrets where name = 'push_cle';
  if v is null and p_cle is not null then perform vault.create_secret(p_cle::text, 'push_cle'); v := p_cle::text; end if;
  return v::jsonb;
end $$;
revoke all on function public.aura_push_cle(jsonb) from public, anon, authenticated;
grant execute on function public.aura_push_cle(jsonb) to service_role;
/* Partie publique seulement : le navigateur en a besoin pour s'abonner. */
create or replace function public.aura_push_publique() returns text
language sql stable security definer set search_path = public, pg_temp as $$ select decrypted_secret::jsonb->>'publique' from vault.decrypted_secrets where name = 'push_cle'; $$;
revoke all on function public.aura_push_publique() from public, anon;
grant execute on function public.aura_push_publique() to authenticated;

-- « Effacer toutes mes données » : les objectifs partent avec les conversations, les appareils ici.
create or replace function public.aura_delete_my_data() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare moi uuid := auth.uid();
begin
  if moi is null then raise exception 'Connexion requise.'; end if;
  delete from public.conversations where user_id = moi;
  delete from public.projects where user_id = moi;
  delete from public.documents where user_id = moi;
  delete from public.files where user_id = moi;      -- les objets du stockage sont supprimés par le client avant l'appel
  delete from public.memories where user_id = moi;
  delete from public.reminders where user_id = moi;
  delete from public.feedback where user_id = moi;
  delete from public.daily_usage where user_id = moi;
  delete from public.objectifs where user_id = moi;
  delete from public.appareils where user_id = moi;
  delete from public.procedures where user_id = moi;
  delete from public.prompts where user_id = moi;
  delete from public.learning_progress where user_id = moi;
  delete from public.job_applications where user_id = moi;
  delete from public.job_offers where user_id = moi;
  delete from public.job_alerts where user_id = moi;
  update public.safety_events set user_id = null, message_id = null where user_id = moi;
  update public.profiles set display_name = null, job_profile = null, email_digest = false where id = moi;
end $$;
revoke all on function public.aura_delete_my_data() from public, anon;
grant execute on function public.aura_delete_my_data() to authenticated;
