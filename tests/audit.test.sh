#!/usr/bin/env bash
# Migration 053 (audit) sur une base PostgreSQL provisoire et vide : chiffres justes, aucun contenu, accès interdits. Jamais sur la base en service.
set -euo pipefail
ici="$(cd "$(dirname "$0")/.." && pwd)"; bin="$(ls -d /usr/lib/postgresql/*/bin | tail -1)"; tmp="$(mktemp -d)"
sous() { if [ "$(id -u)" = 0 ]; then setpriv --reuid=postgres --regid=postgres --clear-groups "$@"; else "$@"; fi; }
[ "$(id -u)" = 0 ] && chown postgres:postgres "$tmp"
trap 'sous "$bin/pg_ctl" -D "$tmp/d" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
sous "$bin/initdb" -D "$tmp/d" -U postgres -A trust >/dev/null
sous "$bin/pg_ctl" -D "$tmp/d" -w -o "-k $tmp -c listen_addresses=''" -l "$tmp/log" start >/dev/null
sql() { psql -X -q -v ON_ERROR_STOP=1 -h "$tmp" -U postgres "$@"; }
sql <<'SQL'
create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create schema storage; grant usage on schema public to anon, authenticated, service_role;
create table auth.users (id uuid primary key, email varchar, is_anonymous boolean, created_at timestamptz);
create table auth.sessions (id uuid, user_id uuid, created_at timestamptz, refreshed_at timestamp, user_agent text, ip inet);
create table storage.objects (bucket_id text, name text, metadata jsonb, created_at timestamptz);
create table public.profiles (id uuid, role text);
create table public.conversations (id uuid, user_id uuid, title text);
create table public.messages (id uuid, user_id uuid, role text, content text, created_at timestamptz);
create table public.documents (id uuid, user_id uuid, kind text, language text, title text, current_version integer, created_at timestamptz);
create table public.document_versions (document_id uuid, version integer, content text);
create table public.files (id uuid, user_id uuid, name text, mime_type text, size_bytes integer, created_at timestamptz);
SQL
sql < "$ici/supabase/migrations/053_audit.sql"; sql < "$ici/supabase/migrations/053_audit.sql" 2>/dev/null   # rejouable
sql < "$ici/tests/audit.sql"
echo "Audit : chiffres, confidentialité et accès vérifiés."
