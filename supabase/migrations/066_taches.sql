-- Étape 7 : tâches programmées et missions longues, faites par le serveur même quand le téléphone est éteint. Ajout seulement.
create table if not exists public.taches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  genre text not null check (genre in ('programmee', 'longue')),
  titre text not null check (length(titre) between 1 and 160),
  consigne text not null check (length(consigne) between 3 and 4000),
  cadence text not null default 'une_fois' check (cadence in ('une_fois', 'jour', 'semaine')),
  minutes integer check (minutes between 0 and 1439),
  jour_semaine integer check (jour_semaine between 0 and 6),
  fuseau text not null default 'UTC' check (length(fuseau) between 1 and 64),
  prochaine timestamptz not null default now(),
  etat text not null default 'active' check (etat in ('active', 'pause', 'finie', 'echec')),
  donnees jsonb not null default '{}'::jsonb,
  essais integer not null default 0,
  verrou timestamptz,
  derniere timestamptz,
  resultat text check (length(resultat) <= 400),
  created_at timestamptz not null default now()
);
create index if not exists taches_dues_idx on public.taches (prochaine) where etat = 'active';
create index if not exists taches_user_idx on public.taches (user_id, created_at desc);
alter table public.taches enable row level security;
drop policy if exists taches_lire on public.taches;
create policy taches_lire on public.taches for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists taches_effacer on public.taches;
create policy taches_effacer on public.taches for delete to authenticated using (user_id = (select auth.uid()));
-- Une personne lit et supprime ses tâches ; les pauses passent par la fonction ci-dessous, tout le reste par le serveur.
revoke all on public.taches from public, anon, authenticated;
grant select, delete on public.taches to authenticated;
grant select, insert, update, delete on public.taches to service_role;

create or replace function public.aura_tache_pause(p_id uuid, p_pause boolean) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  -- Une reprise ne rattrape pas les passages manqués : elle vise une date à venir (un jour ou une semaine plus loin tant qu'il le faut).
  update public.taches t set etat = case when p_pause then 'pause' else 'active' end, essais = 0,
    prochaine = case when p_pause or t.genre = 'longue' then case when p_pause then t.prochaine else now() end
      when t.prochaine > now() then t.prochaine
      when t.cadence = 'jour' then t.prochaine + (ceil(extract(epoch from now() - t.prochaine) / 86400) * interval '1 day')
      when t.cadence = 'semaine' then t.prochaine + (ceil(extract(epoch from now() - t.prochaine) / 604800) * interval '7 days')
      else now() end
  where t.id = p_id and t.user_id = auth.uid() and t.etat = case when p_pause then 'active' else 'pause' end;
  return found;
end $$;
revoke all on function public.aura_tache_pause(uuid, boolean) from public, anon;
grant execute on function public.aura_tache_pause(uuid, boolean) to authenticated;

/* Création avec ses limites, sous verrou : deux demandes en même temps ne les dépassent pas. */
create or replace function public.aura_tache_creer(p_user uuid, p_ligne jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_genre text := p_ligne->>'genre'; v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('taches'));
  if v_genre = 'programmee' and (select count(*) from public.taches where user_id = p_user and genre = 'programmee' and etat in ('active', 'pause')) >= 5 then return '{"refus":"nombre"}'; end if;
  if v_genre = 'longue' and (select count(*) from public.taches where user_id = p_user and genre = 'longue' and created_at > now() - interval '1 day') >= 2 then return '{"refus":"jour"}'; end if;
  if v_genre = 'longue' and (select count(*) from public.taches where genre = 'longue' and etat = 'active') >= 10 then return '{"refus":"site"}'; end if;
  if v_genre = 'programmee' and (select count(*) from public.taches where genre = 'programmee' and etat = 'active') >= 300 then return '{"refus":"site"}'; end if;
  insert into public.taches (user_id, conversation_id, genre, titre, consigne, cadence, minutes, jour_semaine, fuseau, prochaine, donnees)
  values (p_user, (p_ligne->>'conversation_id')::uuid, v_genre, p_ligne->>'titre', p_ligne->>'consigne', coalesce(p_ligne->>'cadence', 'une_fois'), (p_ligne->>'minutes')::integer, (p_ligne->>'jour_semaine')::integer,
    coalesce(p_ligne->>'fuseau', 'UTC'), coalesce((p_ligne->>'prochaine')::timestamptz, now()), coalesce(p_ligne->'donnees', '{}'::jsonb)) returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;
revoke all on function public.aura_tache_creer(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.aura_tache_creer(uuid, jsonb) to service_role;

/* Les tâches à faire maintenant, réservées pour ce passage. Un passage interrompu est repris au bout de cinq minutes. */
create or replace function public.aura_taches_prendre(p_max integer) returns setof public.taches
language sql security definer set search_path = public, pg_temp as $$
  update public.taches t set verrou = now()
  where t.id in (select id from public.taches where etat = 'active' and prochaine <= now() and (verrou is null or verrou < now() - interval '5 minutes') order by prochaine limit least(greatest(p_max, 1), 5) for update skip locked)
  returning t.*;
$$;
revoke all on function public.aura_taches_prendre(integer) from public, anon, authenticated;
grant execute on function public.aura_taches_prendre(integer) to service_role;

-- « Effacer mes données » efface aussi les tâches, avec les conversations.
create or replace function public.aura_taches_suivre_effacement() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from public.taches where conversation_id = old.id;
  return old;
end $$;
revoke all on function public.aura_taches_suivre_effacement() from public, anon, authenticated;
drop trigger if exists taches_conversation_effacee on public.conversations;
create trigger taches_conversation_effacee before delete on public.conversations for each row execute function public.aura_taches_suivre_effacement();

select cron.schedule('aura-taches', '* * * * *', $$
  select net.http_post(url := 'https://utqjakskdevnowxrqpyw.supabase.co/functions/v1/aura-taches', body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')))
  where exists (select 1 from public.taches where etat = 'active' and prochaine <= now() and (verrou is null or verrou < now() - interval '5 minutes'));
$$);
