-- AURA — questions restées sans source fiable, pour savoir quelles fiches rédiger ensuite.
-- Aucun identifiant d'utilisateur n'est conservé ; les lignes sont effacées après 90 jours.
create table if not exists public.unanswered_queries (
  id uuid primary key default gen_random_uuid(),
  query_text text not null check (length(query_text) <= 500),
  created_at timestamptz not null default now()
);
alter table public.unanswered_queries enable row level security;   -- aucune politique : réservé au serveur
create index if not exists unanswered_queries_created_idx on public.unanswered_queries (created_at desc);
select cron.schedule('aura-purge-sans-reponse', '23 3 * * *', $$ delete from public.unanswered_queries where created_at < now() - interval '90 days' $$);
