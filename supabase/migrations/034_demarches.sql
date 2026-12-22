-- Démarches pas à pas : dossiers de la personne (plan, cases cochées, date limite). Visibles par elle seule.
create table if not exists public.procedures (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  demande text not null check (length(demande) <= 600),
  titre text not null check (length(titre) <= 140),
  plan jsonb not null,
  checked jsonb not null default '[]'::jsonb check (jsonb_typeof(checked) = 'array' and jsonb_array_length(checked) <= 60),
  deadline date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists procedures_user_idx on public.procedures (user_id, created_at desc);
alter table public.procedures enable row level security;
drop policy if exists procedures_own on public.procedures;
create policy procedures_own on public.procedures for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists procedures_own_update on public.procedures;
create policy procedures_own_update on public.procedures for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists procedures_own_delete on public.procedures;
create policy procedures_own_delete on public.procedures for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.procedures from anon, authenticated;
grant select, delete on public.procedures to authenticated;
grant update (checked, deadline, updated_at) on public.procedures to authenticated;
