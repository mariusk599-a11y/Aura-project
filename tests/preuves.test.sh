#!/usr/bin/env bash
# Migration 077 sur une base PostgreSQL provisoire et vide : accès interdit, effacement avec le message, purge. Jamais sur la base en service.
set -euo pipefail
ici="$(cd "$(dirname "$0")/.." && pwd)"; bin="$(ls -d /usr/lib/postgresql/*/bin | tail -1)"; tmp="$(mktemp -d)"
sous() { if [ "$(id -u)" = 0 ]; then setpriv --reuid=postgres --regid=postgres --clear-groups "$@"; else "$@"; fi; }
[ "$(id -u)" = 0 ] && chown postgres:postgres "$tmp"
trap 'sous "$bin/pg_ctl" -D "$tmp/d" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
sous "$bin/initdb" -D "$tmp/d" -U postgres -A trust >/dev/null
sous "$bin/pg_ctl" -D "$tmp/d" -w -o "-k $tmp -c listen_addresses=''" -l "$tmp/log" start >/dev/null
sql() { psql -X -q -v ON_ERROR_STOP=1 -h "$tmp" -U postgres "$@"; }
sql <<'SQL'
create role anon; create role authenticated; create role service_role bypassrls; grant usage on schema public to anon, authenticated, service_role;
create table public.messages (id uuid primary key); create schema cron; create function cron.schedule(a text, b text, c text) returns bigint language sql as 'select 1::bigint';
SQL
f="$ici/supabase/migrations/077_preuves.sql"; sql < "$f"; sql < "$f" 2>/dev/null   # rejouable
sql <<'SQL'
insert into public.messages values ('11111111-1111-4111-8111-111111111111'), ('22222222-2222-4222-8222-222222222222');
set role service_role;
insert into public.preuves (message_id, url, titre, origine, rang, raison, etat, motif, lue) values ('11111111-1111-4111-8111-111111111111', 'https://a.test', 'a', 'web', 'A', 'officiel', 'utilisee', null, true), ('22222222-2222-4222-8222-222222222222', null, 'b', 'bibliotheque', null, '', 'ecartee', 'x', false);
reset role;
do $$ declare r text; begin
  foreach r in array array['anon', 'authenticated'] loop
    execute format('set local role %I', r);
    begin perform 1 from public.preuves; raise exception 'lecture ouverte à %', r; exception when insufficient_privilege then null; end;
    begin perform public.aura_purge_preuves(); raise exception 'purge ouverte à %', r; exception when insufficient_privilege then null; end;
    reset role;
  end loop;
  begin insert into public.preuves (message_id, titre, origine, etat) values ('11111111-1111-4111-8111-111111111111', 'z', 'web', 'inventee'); raise exception 'état inconnu accepté'; exception when check_violation then null; end;
  delete from public.messages where id = '11111111-1111-4111-8111-111111111111';
  if (select count(*) from public.preuves) <> 1 then raise exception 'preuves gardées après effacement du message'; end if;
  update public.preuves set cree_le = now() - interval '91 days';
  if public.aura_purge_preuves() <> 1 then raise exception 'purge'; end if;
end $$;
SQL
echo "Suivi des preuves : accès, effacement et purge vérifiés."
