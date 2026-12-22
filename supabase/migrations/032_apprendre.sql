-- Mode Apprendre : progrès de chaque personne (leçons faites, scores, erreurs à réviser). Visible par la personne seule.
create table if not exists public.learning_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  sujet text not null check (length(sujet) <= 300),
  titre text not null check (length(titre) <= 140),
  niveau text not null check (niveau in ('6-8', '9-12', 'college', 'lycee', 'adulte', 'expert')),
  score smallint not null check (score >= 0),
  total smallint not null check (total between 1 and 8 and score <= total),
  revision boolean not null default false,
  erreurs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists learning_progress_user_idx on public.learning_progress (user_id, created_at desc);
alter table public.learning_progress enable row level security;
drop policy if exists learning_progress_select_own on public.learning_progress;
create policy learning_progress_select_own on public.learning_progress for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists learning_progress_delete_own on public.learning_progress;
create policy learning_progress_delete_own on public.learning_progress for delete to authenticated using (user_id = (select auth.uid()));
revoke insert, update on public.learning_progress from anon, authenticated;
grant select, delete on public.learning_progress to authenticated;
