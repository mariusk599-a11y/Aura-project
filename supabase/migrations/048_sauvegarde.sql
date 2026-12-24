-- Sauvegarde de la base dans un espace privé, page par page. Aucune donnée n'est modifiée ; seul le serveur y a accès.
insert into storage.buckets (id, name, public, file_size_limit) values ('aura-sauvegardes', 'aura-sauvegardes', false, 52428800)
on conflict (id) do update set public = false;

create table if not exists public.sauvegardes (
  id uuid primary key default gen_random_uuid(),
  debut timestamptz not null default now(),
  fin timestamptz,
  etat text not null default 'en_cours' check (etat in ('en_cours', 'terminee', 'echec')),
  tables text[] not null,
  position integer not null default 0,
  bloc bigint not null default 0,
  fichiers jsonb not null default '[]',
  erreur text
);
alter table public.sauvegardes enable row level security;
revoke all on public.sauvegardes from public, anon, authenticated;
grant select, insert, update on public.sauvegardes to service_role;

-- Colonnes calculées par la base : elles se refont seules, on ne les garde pas.
create or replace function public.aura_sauvegarde_calculees(p_table text) returns text[] language sql stable security definer set search_path = pg_catalog as $$
  select coalesce(array_agg(attname::text), '{}') from pg_attribute
  where attrelid = to_regclass(format('public.%I', p_table)) and attnum > 0 and not attisdropped and attgenerated <> ''
$$;

create or replace function public.aura_sauvegarde_tables() returns text[] language sql stable security definer set search_path = pg_catalog as $$
  select array_append(array_agg(c.relname::text order by c.relname), 'auth.users') from pg_class c
  where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname <> 'sauvegardes'
$$;

-- Une page : les lignes des blocs [p_bloc, p_bloc + p_blocs[, une ligne JSON par enregistrement.
-- Comptes : ni mot de passe ni jeton, seulement de quoi retrouver à qui appartient chaque donnée.
create or replace function public.aura_sauvegarde_page(p_table text, p_bloc bigint, p_blocs integer) returns table (n bigint, lignes text, blocs bigint)
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
declare r regclass;
begin
  if not (p_table = any (public.aura_sauvegarde_tables())) then raise exception 'table inconnue'; end if;
  if p_table = 'auth.users' then
    return query select count(*), string_agg(jsonb_build_object('id', u.id, 'email', u.email, 'is_anonymous', u.is_anonymous, 'email_confirmed_at', u.email_confirmed_at, 'created_at', u.created_at)::text, E'\n'), 0::bigint from auth.users u;
    return;
  end if;
  r := format('public.%I', p_table)::regclass;
  return query execute format(
    'select count(*), string_agg((to_jsonb(t) - $1)::text, E''\n''), pg_relation_size(%L::regclass) / current_setting(''block_size'')::bigint from public.%I t where ctid >= $2 and ctid < $3', r, p_table)
    using public.aura_sauvegarde_calculees(p_table), format('(%s,0)', p_bloc)::tid, format('(%s,0)', p_bloc + p_blocs)::tid;
end $$;

-- Preuve de restauration : combien de ces lignes redonnent exactement l'enregistrement d'origine ? N'écrit rien.
create or replace function public.aura_sauvegarde_essai(p_table text, p_lignes text) returns bigint
language plpgsql stable security definer set search_path = public, extensions, pg_temp as $$
declare n bigint;
begin
  if not (p_table = any (public.aura_sauvegarde_tables())) then raise exception 'table inconnue'; end if;
  if p_table = 'auth.users' then
    select count(*) into n from string_to_table(p_lignes, E'\n') l where to_jsonb(jsonb_populate_record(null::auth.users, l::jsonb)) @> l::jsonb;
  else
    execute format('select count(*) from string_to_table($1, E''\n'') l where to_jsonb(jsonb_populate_record(null::public.%I, l::jsonb)) - $2 = l::jsonb', p_table)
      into n using p_lignes, public.aura_sauvegarde_calculees(p_table);
  end if;
  return n;
end $$;
revoke all on function public.aura_sauvegarde_calculees(text), public.aura_sauvegarde_tables(), public.aura_sauvegarde_page(text, bigint, integer), public.aura_sauvegarde_essai(text, text) from public, anon, authenticated;
grant execute on function public.aura_sauvegarde_tables(), public.aura_sauvegarde_page(text, bigint, integer), public.aura_sauvegarde_essai(text, text) to service_role;
