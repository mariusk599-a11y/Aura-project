-- Actions demandées par l'administrateur : proposées par Aura, faites seulement après sa confirmation. Ajout seulement.
create table if not exists public.actions_admin (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete cascade,
  genre text not null check (genre in ('courriel', 'rappel', 'tache')),
  contenu jsonb not null check (length(contenu::text) <= 20000),
  etat text not null default 'proposee' check (etat in ('proposee', 'en_cours', 'faite', 'echec', 'annulee')),
  preuve text check (length(preuve) <= 300),
  created_at timestamptz not null default now(),
  traitee timestamptz
);
create index if not exists actions_admin_user_idx on public.actions_admin (user_id, created_at desc);
alter table public.actions_admin enable row level security;
-- Aucun accès depuis le navigateur : tout passe par le serveur, qui vérifie le rôle et la confirmation.
revoke all on public.actions_admin from public, anon, authenticated;
grant select, insert, update on public.actions_admin to service_role;

/* Réserve une action pour une seule exécution : deux appuis en même temps n'envoient pas deux fois. */
create or replace function public.aura_action_prendre(p_id uuid, p_user uuid) returns setof public.actions_admin
language sql security definer set search_path = public, pg_temp as $$
  update public.actions_admin a set etat = 'en_cours', traitee = now()
  where a.id = p_id and a.user_id = p_user and a.etat = 'proposee' and a.created_at > now() - interval '1 day'
    and exists (select 1 from public.profiles p where p.id = p_user and p.role = 'admin')
  returning a.*;
$$;
revoke all on function public.aura_action_prendre(uuid, uuid) from public, anon, authenticated;
grant execute on function public.aura_action_prendre(uuid, uuid) to service_role;
