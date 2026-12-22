-- AURA — un même média présent dans plusieurs fils (ex. Le Monde Afrique et Le Monde international) ne compte qu'une fois
-- dans le recoupement. Ajout de grands fils d'information internationaux (voir aussi la console, rubrique Veille).
create or replace function public.aura_news_recluster(p_days integer default 4)
returns integer language sql security definer set search_path to 'public', 'extensions', 'pg_temp' as $$
  with recent as (
    select i.id, lower(f.publisher) as media, lower(i.title) t, i.published_at
    from public.news_items i join public.news_feeds f on f.id = i.feed_id
    where i.published_at > now() - make_interval(days => p_days)),
  counts as (
    select a.id, count(distinct b.media) as n
    from recent a join recent b on b.published_at between a.published_at - interval '2 days' and a.published_at + interval '2 days'
      and (b.id = a.id or similarity(a.t, b.t) >= 0.32)
    group by a.id
  ),
  upd as (update public.news_items i set corroboration = c.n from counts c where c.id = i.id and i.corroboration <> c.n returning 1)
  select count(*)::integer from upd;
$$;

insert into public.news_feeds (label, publisher, url, country, trust, official, enabled) values
 ('BBC Afrique', 'BBC News Afrique', 'https://www.bbc.com/afrique/index.xml', 'GB', 4, false, true),
 ('France 24 — à la une', 'France 24', 'https://www.france24.com/fr/rss', 'FR', 4, false, true),
 ('RFI — monde', 'Radio France Internationale', 'https://www.rfi.fr/fr/rss', 'FR', 4, false, true),
 ('Le Monde — international', 'Le Monde', 'https://www.lemonde.fr/international/rss_full.xml', 'FR', 4, false, true),
 ('Le Monde — économie', 'Le Monde', 'https://www.lemonde.fr/economie/rss_full.xml', 'FR', 4, false, true),
 ('Le Monde — sciences', 'Le Monde', 'https://www.lemonde.fr/sciences/rss_full.xml', 'FR', 4, false, true),
 ('franceinfo — titres', 'franceinfo', 'https://www.francetvinfo.fr/titres.rss', 'FR', 4, false, true),
 ('Le Figaro — actualités', 'Le Figaro', 'https://www.lefigaro.fr/rss/figaro_actualites.xml', 'FR', 4, false, true),
 ('Euronews — français', 'Euronews', 'https://fr.euronews.com/rss', 'INT', 4, false, true),
 ('TV5Monde — info', 'TV5Monde', 'https://information.tv5monde.com/rss.xml', 'INT', 4, false, true),
 ('OMS — actualités', 'Organisation mondiale de la santé', 'https://www.who.int/rss-feeds/news-english.xml', 'INT', 5, true, true),
 ('BBC News — world', 'BBC News', 'https://feeds.bbci.co.uk/news/world/rss.xml', 'GB', 4, false, true),
 ('The Guardian — world', 'The Guardian', 'https://www.theguardian.com/world/rss', 'GB', 4, false, true),
 ('New York Times — world', 'The New York Times', 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml', 'US', 4, false, true),
 ('NPR — news', 'NPR', 'https://feeds.npr.org/1001/rss.xml', 'US', 4, false, true),
 ('Al Jazeera — all', 'Al Jazeera', 'https://www.aljazeera.com/xml/rss/all.xml', 'QA', 4, false, true),
 ('ScienceDaily — all', 'ScienceDaily', 'https://www.sciencedaily.com/rss/all.xml', 'US', 3, false, true),
 ('Nature — news', 'Nature', 'https://www.nature.com/nature.rss', 'GB', 5, false, true)
on conflict do nothing;
