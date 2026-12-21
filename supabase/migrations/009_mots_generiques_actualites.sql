-- AURA — les mots génériques (« dernières », « nouvelles », « actualités »…) ne comptent pas comme mots du sujet.
create or replace function public.aura_match_news(query_text text, p_days integer default 14, match_count integer default 6)
returns table (id uuid, title text, summary text, url text, published_at timestamptz, publisher text, trust smallint, official boolean, corroboration integer, score double precision)
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  with terms as (
    select websearch_to_tsquery('public.fr_unaccent', t) as q
    from unnest(string_to_array(lower(query_text), ' or ')) as t
    where length(btrim(t)) > 0
      -- Mots génériques d'une question d'actualité : ils ne disent rien du sujet.
      and extensions.unaccent(btrim(t)) not in ('derniere', 'dernieres', 'dernier', 'derniers', 'nouvelle', 'nouvelles', 'actualite', 'actualites',
        'info', 'infos', 'information', 'informations', 'news', 'recent', 'recente', 'recentes', 'recents', 'aujourd', 'hui', 'semaine', 'jour', 'quoi', 'neuf')
  ),
  need as (select least(2, count(*))::int as n from terms where q::text <> '')
  select i.id, i.title, i.summary, i.url, i.published_at, f.publisher, f.trust, f.official, i.corroboration,
    ts_rank_cd(i.fts, websearch_to_tsquery('public.fr_unaccent', query_text))
      * (1.0 / (1 + extract(epoch from now() - i.published_at) / 86400.0 / 3))
      * (1 + least(i.corroboration, 4) * 0.5) * (0.6 + f.trust * 0.1) as score
  from public.news_items i join public.news_feeds f on f.id = i.feed_id
  where f.enabled and i.published_at > now() - make_interval(days => p_days)
    and i.fts @@ websearch_to_tsquery('public.fr_unaccent', query_text)
    and (select count(*) from terms where q::text <> '' and i.fts @@ q) >= (select n from need)
  order by score desc limit least(greatest(match_count, 1), 12);
$$;
revoke all on function public.aura_match_news(text, integer, integer) from public, anon, authenticated;
grant execute on function public.aura_match_news(text, integer, integer) to service_role;
