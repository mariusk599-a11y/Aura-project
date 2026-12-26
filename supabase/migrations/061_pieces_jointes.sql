-- Texte des documents envoyés dans une conversation, gardé pour la personne seule (accord de l'administrateur, 26/12/2026).
-- Ajout seulement. Effacé avec la conversation, les données ou le compte (cascades) : aura_delete_my_data supprime déjà les conversations.
create table if not exists public.pieces_jointes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  nom text not null check (length(nom) between 1 and 200),
  texte text not null check (length(texte) between 1 and 40000),
  created_at timestamptz not null default now(),
  unique (conversation_id, nom)
);
create index if not exists pieces_jointes_user_idx on public.pieces_jointes (user_id, created_at desc);
alter table public.pieces_jointes enable row level security;
drop policy if exists pieces_jointes_lire on public.pieces_jointes;
create policy pieces_jointes_lire on public.pieces_jointes for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists pieces_jointes_effacer on public.pieces_jointes;
create policy pieces_jointes_effacer on public.pieces_jointes for delete to authenticated using (user_id = (select auth.uid()));
-- Seul le serveur écrit.
revoke all on public.pieces_jointes from anon, authenticated;
grant select, delete on public.pieces_jointes to authenticated;
grant select, insert, update, delete on public.pieces_jointes to service_role;
