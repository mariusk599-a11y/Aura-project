-- Assistant de la console : ses échanges restent d'une visite à l'autre, et ce qui demande un changement du programme est noté.
-- Lisible par le serveur seulement, chacun ses échanges, effacés après 90 jours ou sur demande. Aucune table existante n'est modifiée.
create table if not exists public.assistant_echanges (
  id bigint generated always as identity primary key,
  admin_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  texte text not null check (length(texte) between 1 and 6000),
  detail jsonb check (length(detail::text) <= 12000),
  cree_le timestamptz not null default now()
);
create index if not exists assistant_echanges_admin on public.assistant_echanges (admin_id, id desc);
create table if not exists public.aura_reparations (
  id uuid primary key default gen_random_uuid(),
  titre text not null check (length(titre) between 3 and 200),
  detail text not null check (length(detail) between 10 and 3000),
  message_id uuid references public.messages(id) on delete set null,
  faite boolean not null default false,
  cree_par uuid references auth.users(id) on delete set null,
  cree_le timestamptz not null default now()
);
create index if not exists aura_reparations_message on public.aura_reparations (message_id);
create index if not exists aura_reparations_par on public.aura_reparations (cree_par);
alter table public.assistant_echanges enable row level security;   -- aucune politique : réservé au serveur
alter table public.aura_reparations enable row level security;
revoke all on public.assistant_echanges, public.aura_reparations from public, anon, authenticated;
grant select, insert, delete on public.assistant_echanges to service_role;
grant select, insert, update, delete on public.aura_reparations to service_role;
