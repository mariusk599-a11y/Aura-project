-- Trace technique de chaque demande : AURA-TRACE-2026-000001. Ajout seul, aucune table existante n'est modifiée.
-- Jamais le texte de la conversation, ni le nom, ni le compte. Effacée avec la conversation, sinon après 30 jours.
create sequence if not exists public.traces_numero;
create table if not exists public.traces (
  id text primary key check (id ~ '^AURA-TRACE-[0-9]{4}-[0-9]{6,}$'),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  message_id uuid,
  canal text not null check (canal in ('ecrit', 'oral')),
  issue text not null check (length(issue) <= 40),
  detail jsonb not null check (length(detail::text) <= 12000),
  created_at timestamptz not null default now()
);
create index if not exists traces_date on public.traces (created_at desc);
create index if not exists traces_conversation on public.traces (conversation_id);
create index if not exists traces_message on public.traces (message_id);
alter table public.traces enable row level security;
revoke all on public.traces from public, anon, authenticated;
revoke all on sequence public.traces_numero from public, anon, authenticated;
grant select, insert, delete on public.traces to service_role;
grant usage on sequence public.traces_numero to service_role;

-- Le numéro est donné par la base : deux demandes simultanées n'ont jamais le même.
create or replace function public.aura_tracer(p_conversation uuid, p_message uuid, p_detail jsonb) returns text language sql security definer set search_path = '' as $$
  insert into public.traces (id, conversation_id, message_id, canal, issue, detail)
  select 'AURA-TRACE-' || to_char(now() at time zone 'utc', 'YYYY') || '-' || case when n < 1000000 then lpad(n::text, 6, '0') else n::text end, p_conversation, p_message, p_detail->>'canal', p_detail->>'issue', p_detail - 'canal' - 'issue'
  from (select nextval('public.traces_numero') n) x returning id;
$$;
revoke all on function public.aura_tracer(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.aura_tracer(uuid, uuid, jsonb) to service_role;

create or replace function public.aura_purge_traces() returns integer language sql security definer set search_path = '' as $$
  with e as (delete from public.traces where created_at < now() - interval '30 days' returning 1) select count(*)::integer from e;
$$;
revoke all on function public.aura_purge_traces() from public, anon, authenticated;
grant execute on function public.aura_purge_traces() to service_role;
select cron.schedule('aura-purge-traces', '44 3 * * *', $$select public.aura_purge_traces()$$);
