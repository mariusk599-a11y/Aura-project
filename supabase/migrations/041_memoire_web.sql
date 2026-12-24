-- Résultats de recherche web réutilisés quelques heures : la même question ne consomme qu'une recherche.
-- La question n'est jamais enregistrée : la clé est une empreinte (SHA-256). Accès réservé au serveur.
create table if not exists public.web_memoire (
  cle text primary key check (length(cle) = 64),
  resultats jsonb not null,
  cree_le timestamptz not null default now()
);
create index if not exists web_memoire_cree_le on public.web_memoire (cree_le);
alter table public.web_memoire enable row level security;
revoke all on public.web_memoire from anon, authenticated;
grant select, insert, update, delete on public.web_memoire to service_role;
