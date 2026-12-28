-- Suivi des preuves : pour chaque réponse, les pages trouvées, écartées, retenues et citées, avec leur classement de A à E.
-- Aucun mot de la conversation. Effacé avec le message, sinon après 90 jours. Ajout seul : aucune table existante n'est modifiée.
create table if not exists public.preuves (
  id bigint generated always as identity primary key,
  message_id uuid not null references public.messages(id) on delete cascade,
  url text check (length(url) <= 500), titre text not null check (length(titre) <= 200),
  origine text not null check (origine in ('web', 'bibliotheque')),
  rang text check (rang in ('A', 'B', 'C', 'D', 'E')), raison text not null default '' check (length(raison) <= 120),
  etat text not null check (etat in ('ecartee', 'retenue', 'utilisee')), motif text check (length(motif) <= 120),
  lue boolean not null default false,
  cree_le timestamptz not null default now()
);
create index if not exists preuves_message on public.preuves (message_id);
create index if not exists preuves_date on public.preuves (cree_le);
alter table public.preuves enable row level security;   -- aucune politique : réservé au serveur
revoke all on public.preuves from public, anon, authenticated;
grant select, insert, delete on public.preuves to service_role;

create or replace function public.aura_purge_preuves() returns integer language sql security definer set search_path = '' as $$
  with e as (delete from public.preuves where cree_le < now() - interval '90 days' returning 1) select count(*)::integer from e;
$$;
revoke all on function public.aura_purge_preuves() from public, anon, authenticated;
grant execute on function public.aura_purge_preuves() to service_role;
select cron.schedule('aura-purge-preuves', '49 3 * * *', $$select public.aura_purge_preuves()$$);
