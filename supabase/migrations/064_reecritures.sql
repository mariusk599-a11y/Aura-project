-- Journal d'Aura Rewriter : une ligne par réécriture. Ajout seul, aucune table existante n'est modifiée.
-- Seuls les passages modifiés sont gardés, jamais la conversation entière. Effacé avec la conversation.
create table if not exists public.reecritures (
  rewrite_id text primary key check (length(rewrite_id) <= 60),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  original_text text not null check (length(original_text) <= 8000),
  rewritten_text text not null check (length(rewritten_text) <= 8000),
  correction_type text[] not null default '{}',
  evidence jsonb not null default '[]'::jsonb,
  model_used text,
  attempts smallint not null default 0 check (attempts between 0 and 2),
  verification_status text not null check (verification_status in ('pending', 'accepted', 'refused')),
  created_at timestamptz not null default now()
);
create index if not exists reecritures_date on public.reecritures (created_at desc);
create index if not exists reecritures_conversation on public.reecritures (conversation_id);
alter table public.reecritures enable row level security;
revoke all on public.reecritures from public, anon, authenticated;
grant select, insert, update, delete on public.reecritures to service_role;

-- Conservation minimale : 90 jours. La fonction est appelée chaque nuit par la tâche planifiée ci-dessous.
create or replace function public.aura_purge_reecritures() returns integer language sql security definer set search_path = '' as $$
  with e as (delete from public.reecritures where created_at < now() - interval '90 days' returning 1) select count(*)::integer from e;
$$;
revoke all on function public.aura_purge_reecritures() from public, anon, authenticated;
grant execute on function public.aura_purge_reecritures() to service_role;
select cron.schedule('aura-purge-reecritures', '29 3 * * *', $$select public.aura_purge_reecritures()$$);
