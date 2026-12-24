#!/usr/bin/env bash
# Migration 049 sur une base PostgreSQL provisoire et vide : règles du registre et accès interdits. Jamais sur la base en service.
set -euo pipefail
ici="$(cd "$(dirname "$0")/.." && pwd)"; bin="$(ls -d /usr/lib/postgresql/*/bin | tail -1)"; tmp="$(mktemp -d)"
sous() { if [ "$(id -u)" = 0 ]; then setpriv --reuid=postgres --regid=postgres --clear-groups "$@"; else "$@"; fi; }
[ "$(id -u)" = 0 ] && chown postgres:postgres "$tmp"
trap 'sous "$bin/pg_ctl" -D "$tmp/d" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
sous "$bin/initdb" -D "$tmp/d" -U postgres -A trust >/dev/null
sous "$bin/pg_ctl" -D "$tmp/d" -w -o "-k $tmp -c listen_addresses=''" -l "$tmp/log" start >/dev/null
sql() { psql -X -q -v ON_ERROR_STOP=1 -h "$tmp" -U postgres "$@"; }
sql -c "create role anon; create role authenticated; create role service_role bypassrls; create schema extensions; create extension pgcrypto schema extensions; grant usage on schema public to anon, authenticated, service_role; create table public.profiles(id uuid primary key); insert into public.profiles values ('00000000-0000-0000-0000-000000000001')"
sql < "$ici/supabase/migrations/049_registre_competences.sql"; sql < "$ici/supabase/migrations/049_registre_competences.sql" 2>/dev/null   # rejouable
sql < "$ici/supabase/migrations/050_validation_et_sauvegarde_auto.sql"; sql < "$ici/supabase/migrations/050_validation_et_sauvegarde_auto.sql" 2>/dev/null
sql < "$ici/supabase/migrations/052_avis_professionnels.sql"; sql < "$ici/supabase/migrations/052_avis_professionnels.sql" 2>/dev/null
sql < "$ici/tests/registre.sql"; sql < "$ici/tests/validation.sql"; sql < "$ici/tests/avis-pro.sql"
echo "Registre : règles et accès vérifiés."
