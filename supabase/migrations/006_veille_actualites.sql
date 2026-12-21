-- AURA — veille d'actualités vérifiées par recoupement.
-- Des fils RSS de sources reconnues sont relevés toutes les 30 minutes (fonction aura-veille).
-- Une information est « recoupée » quand au moins deux médias indépendants publient le même sujet.
create extension if not exists pg_trgm with schema extensions;

create table if not exists public.news_feeds (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  publisher text not null,
  url text not null unique check (url ~ '^https://'),
  country text not null default 'CI',
  trust smallint not null default 3 check (trust between 1 and 5),
  official boolean not null default false,          -- source officielle (agence d'État, ministère…)
  enabled boolean not null default true,
  last_fetched_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
insert into public.news_feeds (label, publisher, url, country, trust, official) values
  ('AIP — Agence Ivoirienne de Presse', 'Agence Ivoirienne de Presse', 'https://www.aip.ci/feed/', 'CI', 4, true),
  ('RFI — Afrique', 'Radio France Internationale', 'https://www.rfi.fr/fr/afrique/rss', 'FR', 4, false),
  ('Jeune Afrique', 'Jeune Afrique', 'https://www.jeuneafrique.com/feed/', 'FR', 3, false),
  ('Le Monde — Afrique', 'Le Monde', 'https://www.lemonde.fr/afrique/rss_full.xml', 'FR', 4, false)
on conflict (url) do nothing;

create table if not exists public.news_items (
  id uuid primary key default gen_random_uuid(),
  feed_id uuid not null references public.news_feeds(id) on delete cascade,
  url text not null unique,
  title text not null check (length(title) between 3 and 400),
  summary text check (summary is null or length(summary) <= 2000),
  published_at timestamptz not null,
  fetched_at timestamptz not null default now(),
  corroboration integer not null default 1,          -- nombre de médias distincts ayant publié le même sujet
  fts tsvector generated always as (to_tsvector('public.fr_unaccent', title || ' ' || coalesce(summary, ''))) stored
);
create index if not exists news_items_fts_idx on public.news_items using gin (fts);
create index if not exists news_items_pub_idx on public.news_items (published_at desc);
create index if not exists news_items_title_trgm_idx on public.news_items using gin (lower(title) extensions.gin_trgm_ops);

-- Recoupement : pour chaque article récent, nombre de médias distincts ayant un titre proche (±2 jours).
create or replace function public.aura_news_recluster(p_days integer default 4) returns integer
language sql security definer set search_path = public, extensions, pg_temp as $$
  with recent as (select id, feed_id, lower(title) t, published_at from public.news_items where published_at > now() - make_interval(days => p_days)),
  counts as (
    select a.id, count(distinct b.feed_id) as n
    from recent a join recent b on b.published_at between a.published_at - interval '2 days' and a.published_at + interval '2 days'
      and (b.id = a.id or similarity(a.t, b.t) >= 0.32)
    group by a.id
  ),
  upd as (update public.news_items i set corroboration = c.n from counts c where c.id = i.id and i.corroboration <> c.n returning 1)
  select count(*)::integer from upd;
$$;

-- Recherche d'actualités : pertinence × fraîcheur × recoupement × fiabilité de la source.
create or replace function public.aura_match_news(query_text text, p_days integer default 14, match_count integer default 6)
returns table (id uuid, title text, summary text, url text, published_at timestamptz, publisher text, trust smallint, official boolean, corroboration integer, score double precision)
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select i.id, i.title, i.summary, i.url, i.published_at, f.publisher, f.trust, f.official, i.corroboration,
    ts_rank_cd(i.fts, websearch_to_tsquery('public.fr_unaccent', query_text))
      * (1.0 / (1 + extract(epoch from now() - i.published_at) / 86400.0 / 3))
      * (1 + least(i.corroboration, 4) * 0.5) * (0.6 + f.trust * 0.1) as score
  from public.news_items i join public.news_feeds f on f.id = i.feed_id
  where f.enabled and i.published_at > now() - make_interval(days => p_days)
    and i.fts @@ websearch_to_tsquery('public.fr_unaccent', query_text)
  order by score desc limit least(greatest(match_count, 1), 12);
$$;

alter table public.news_feeds enable row level security;
alter table public.news_items enable row level security;
-- Les actualités sont publiques : lecture libre, écriture réservée au serveur.
create policy news_feeds_public on public.news_feeds for select to anon, authenticated using (enabled);
create policy news_items_public on public.news_items for select to anon, authenticated using (true);
revoke all on function public.aura_news_recluster(integer) from public, anon, authenticated;
revoke all on function public.aura_match_news(text, integer, integer) from public, anon, authenticated;
grant execute on function public.aura_news_recluster(integer), public.aura_match_news(text, integer, integer) to service_role;
