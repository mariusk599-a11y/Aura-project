-- Tâches et décisions d'un projet, écrites par la personne. Ajout seulement. Effacées avec le projet, les données ou le compte (cascades).
create table if not exists public.projet_elements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  genre text not null check (genre in ('tache', 'decision')),
  texte text not null check (length(btrim(texte)) between 2 and 200),
  echeance date,
  fait boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists projet_elements_user_idx on public.projet_elements (user_id, created_at desc);
create index if not exists projet_elements_projet_idx on public.projet_elements (project_id, created_at desc);
alter table public.projet_elements enable row level security;
drop policy if exists projet_elements_lire on public.projet_elements;
create policy projet_elements_lire on public.projet_elements for select to authenticated using (user_id = (select auth.uid()));
-- Le projet doit appartenir à la même personne : personne n'écrit dans le projet d'un autre.
drop policy if exists projet_elements_ajouter on public.projet_elements;
create policy projet_elements_ajouter on public.projet_elements for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid())));
drop policy if exists projet_elements_modifier on public.projet_elements;
create policy projet_elements_modifier on public.projet_elements for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists projet_elements_effacer on public.projet_elements;
create policy projet_elements_effacer on public.projet_elements for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.projet_elements from public, anon, authenticated;
grant select, insert, delete on public.projet_elements to authenticated;
grant update (texte, echeance, fait) on public.projet_elements to authenticated;
grant select, insert, update, delete on public.projet_elements to service_role;
