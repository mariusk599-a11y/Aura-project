#!/usr/bin/env bash
# Migration 054 (effacement) sur une base PostgreSQL provisoire : tout ce qui appartient à la personne disparaît, rien chez les autres. Jamais sur la base en service.
set -euo pipefail
ici="$(cd "$(dirname "$0")/.." && pwd)"; bin="$(ls -d /usr/lib/postgresql/*/bin | tail -1)"; tmp="$(mktemp -d)"
sous() { if [ "$(id -u)" = 0 ]; then setpriv --reuid=postgres --regid=postgres --clear-groups "$@"; else "$@"; fi; }
[ "$(id -u)" = 0 ] && chown postgres:postgres "$tmp"
trap 'sous "$bin/pg_ctl" -D "$tmp/d" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
sous "$bin/initdb" -D "$tmp/d" -U postgres -A trust >/dev/null
sous "$bin/pg_ctl" -D "$tmp/d" -w -o "-k $tmp -c listen_addresses=''" -l "$tmp/log" start >/dev/null
sql() { psql -X -q -v ON_ERROR_STOP=1 -h "$tmp" -U postgres "$@"; }
sql <<'SQL'
create role anon; create role authenticated; create schema auth; grant usage on schema public, auth to anon, authenticated;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.moi', true), '')::uuid $$;
create table public.profiles (id uuid primary key references auth.users on delete cascade, role text default 'user', display_name text, job_profile text, email_digest boolean);
create table public.conversations (user_id uuid references auth.users on delete cascade);
create table public.projects (user_id uuid references auth.users on delete cascade);
create table public.documents (user_id uuid references auth.users on delete cascade);
create table public.files (user_id uuid references auth.users on delete cascade);
create table public.memories (user_id uuid references auth.users on delete cascade);
create table public.reminders (user_id uuid references auth.users on delete cascade);
create table public.feedback (user_id uuid references auth.users on delete cascade);
create table public.daily_usage (user_id uuid references auth.users on delete cascade);
create table public.procedures (user_id uuid references auth.users on delete cascade);
create table public.prompts (user_id uuid references auth.users on delete cascade);
create table public.learning_progress (user_id uuid references auth.users on delete cascade);
create table public.job_applications (user_id uuid references auth.users on delete cascade);
create table public.job_offers (user_id uuid references auth.users on delete cascade);
create table public.job_alerts (user_id uuid references auth.users on delete cascade);
create table public.objectifs (user_id uuid references auth.users on delete cascade);
create table public.appareils (user_id uuid references auth.users on delete cascade);
create table public.safety_events (user_id uuid, message_id uuid);
create table public.payments (user_id uuid references auth.users on delete restrict);
insert into auth.users select ('00000000-0000-4000-8000-00000000000' || n)::uuid from generate_series(1, 4) n;
insert into public.profiles select id, 'user', 'Awa', 'x', true from auth.users;
update public.profiles set role = 'admin' where id::text like '%4';
insert into public.safety_events select id, id from auth.users;
insert into public.payments select id from auth.users where id::text like '%3';
insert into public.conversations select id from auth.users;
insert into public.projects select id from auth.users;
insert into public.objectifs select id from auth.users;
insert into public.appareils select id from auth.users;
insert into public.documents select id from auth.users;
insert into public.files select id from auth.users;
insert into public.memories select id from auth.users;
insert into public.reminders select id from auth.users;
insert into public.feedback select id from auth.users;
insert into public.daily_usage select id from auth.users;
insert into public.procedures select id from auth.users;
insert into public.prompts select id from auth.users;
insert into public.learning_progress select id from auth.users;
insert into public.job_applications select id from auth.users;
insert into public.job_offers select id from auth.users;
insert into public.job_alerts select id from auth.users;
SQL
f="$ici/supabase/migrations/054_effacement_complet.sql"; sql < "$f"; sql < "$f"   # rejouable
sed -n '/^create or replace function public.aura_delete_my_data/,$p' "$ici/supabase/migrations/071_objectifs_notifications.sql" | sql   # version avec objectifs et appareils
sql <<'SQL'
create function reste(u uuid) returns bigint language plpgsql as $$ declare t text; n bigint; s bigint := 0; begin
  foreach t in array '{conversations,projects,documents,files,memories,reminders,feedback,daily_usage,procedures,prompts,learning_progress,job_applications,job_offers,job_alerts,objectifs,appareils}'::text[] loop execute format('select count(*) from public.%I where user_id = $1', t) into n using u; s := s + n; end loop; return s; end $$;
do $$ declare a uuid := '00000000-0000-4000-8000-000000000001'; b uuid := '00000000-0000-4000-8000-000000000002'; c uuid := '00000000-0000-4000-8000-000000000003'; d uuid := '00000000-0000-4000-8000-000000000004'; begin
  perform set_config('t.moi', a::text, true); perform public.aura_delete_my_data();
  assert reste(a) = 0 and reste(b) = 16, 'effacement incomplet ou trop large';
  assert exists (select 1 from auth.users where id = a) and (select display_name is null and job_profile is null and not email_digest from public.profiles where id = a), 'compte gardé, profil vidé';
  assert not exists (select 1 from public.safety_events where user_id = a), 'incident rendu anonyme';
  assert public.aura_delete_my_account() = 'supprime', 'réponse';
  assert not exists (select 1 from auth.users where id = a), 'compte supprimé';
  perform set_config('t.moi', c::text, true); assert public.aura_delete_my_account() = 'vide' and reste(c) = 0 and exists (select 1 from public.payments where user_id = c), 'preuve d''achat gardée';
  perform set_config('t.moi', d::text, true);
  begin perform public.aura_delete_my_account(); raise exception 'admin supprimé'; exception when others then assert sqlerrm like 'Un compte de la console%', sqlerrm; end;
  assert reste(d) = 16 and reste(b) = 16, 'les autres comptes sont intacts';
  perform set_config('t.moi', '', true);
  begin perform public.aura_delete_my_account(); raise exception 'sans connexion'; exception when others then assert sqlerrm like 'Connexion requise%', sqlerrm; end;
  assert not has_function_privilege('anon', 'public.aura_delete_my_account()', 'execute') and has_function_privilege('authenticated', 'public.aura_delete_my_account()', 'execute'), 'droits';
end $$;
SQL
echo "Effacement : données, compte, preuve d'achat et droits vérifiés."
