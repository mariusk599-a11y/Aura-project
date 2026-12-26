-- Veille : 103 fils de plus, 151 en tout, dont des fils par sujet (jeux vidéo, automobile, mode, religions, insolite…). Vérifiés un par un : ils répondent et publient chaque jour ou presque.
-- Leurs nouvelles sont gardées 7 jours, pour ménager la place ; celles des fils déjà suivis restent 30 jours.
alter table public.news_feeds add column if not exists garde_jours smallint not null default 30 check (garde_jours between 2 and 30);
alter table public.news_feeds add column if not exists theme text check (length(theme) between 2 and 40);
insert into public.news_feeds (label, publisher, url, country, trust, official, garde_jours) values
  ('DW — Monde', 'Deutsche Welle', 'https://rss.dw.com/rdf/rss-en-all', 'DE', 4, false, 7),
  ('DW — Afrique', 'Deutsche Welle', 'https://rss.dw.com/rdf/rss-en-africa', 'DE', 4, false, 7),
  ('Africanews', 'Africanews', 'https://fr.africanews.com/feed/rss', 'CG', 3, false, 7),
  ('The Guardian — Amériques', 'The Guardian', 'https://www.theguardian.com/world/americas/rss', 'GB', 4, false, 7),
  ('The Guardian — Europe', 'The Guardian', 'https://www.theguardian.com/world/europe-news/rss', 'GB', 4, false, 7),
  ('The Guardian — Moyen-Orient', 'The Guardian', 'https://www.theguardian.com/world/middleeast/rss', 'GB', 4, false, 7),
  ('The Guardian — Australie', 'The Guardian', 'https://www.theguardian.com/australia-news/rss', 'GB', 4, false, 7),
  ('The Guardian — sciences', 'The Guardian', 'https://www.theguardian.com/science/rss', 'GB', 4, false, 7),
  ('The Guardian — sport', 'The Guardian', 'https://www.theguardian.com/sport/rss', 'GB', 4, false, 7),
  ('The New York Times — États-Unis', 'The New York Times', 'https://rss.nytimes.com/services/xml/rss/nyt/US.xml', 'US', 4, false, 7),
  ('The New York Times — sciences', 'The New York Times', 'https://rss.nytimes.com/services/xml/rss/nyt/Science.xml', 'US', 4, false, 7),
  ('The New York Times — Afrique', 'The New York Times', 'https://rss.nytimes.com/services/xml/rss/nyt/Africa.xml', 'US', 4, false, 7),
  ('The New York Times — Asie-Pacifique', 'The New York Times', 'https://rss.nytimes.com/services/xml/rss/nyt/AsiaPacific.xml', 'US', 4, false, 7),
  ('PBS NewsHour', 'PBS', 'https://www.pbs.org/newshour/feeds/rss/headlines', 'US', 4, false, 7),
  ('CBC — monde', 'CBC News', 'https://www.cbc.ca/webfeed/rss/rss-world', 'CA', 4, false, 7),
  ('CBC — santé', 'CBC News', 'https://www.cbc.ca/webfeed/rss/rss-health', 'CA', 4, false, 7),
  ('La Presse — international', 'La Presse', 'https://www.lapresse.ca/international/rss', 'CA', 4, false, 7),
  ('Le Devoir', 'Le Devoir', 'https://www.ledevoir.com/rss/manchettes.xml', 'CA', 4, false, 7),
  ('ABC News — Australie', 'ABC Australia', 'https://www.abc.net.au/news/feed/51120/rss.xml', 'AU', 4, false, 7),
  ('RNZ — Nouvelle-Zélande', 'RNZ', 'https://www.rnz.co.nz/rss/national.xml', 'NZ', 4, false, 7),
  ('Yonhap — Corée du Sud', 'Yonhap', 'https://fr.yna.co.kr/RSS/news.xml', 'KR', 4, false, 7),
  ('Channel NewsAsia', 'CNA', 'https://www.channelnewsasia.com/api/v1/rss-outbound-feed?_format=xml', 'SG', 4, false, 7),
  ('The Straits Times — Asie', 'The Straits Times', 'https://www.straitstimes.com/news/asia/rss.xml', 'SG', 4, false, 7),
  ('The Hindu — international', 'The Hindu', 'https://www.thehindu.com/news/international/feeder/default.rss', 'IN', 4, false, 7),
  ('Dawn — Pakistan', 'Dawn', 'https://www.dawn.com/feeds/home', 'PK', 4, false, 7),
  ('Bangkok Post', 'Bangkok Post', 'https://www.bangkokpost.com/rss/data/topstories.xml', 'TH', 4, false, 7),
  ('Rappler — Philippines', 'Rappler', 'https://www.rappler.com/feed/', 'PH', 4, false, 7),
  ('South China Morning Post', 'South China Morning Post', 'https://www.scmp.com/rss/91/feed', 'HK', 3, false, 7),
  ('The Times of Central Asia', 'The Times of Central Asia', 'https://timesca.com/feed/', 'KG', 3, false, 7),
  ('Buenos Aires Times', 'Buenos Aires Times', 'https://www.batimes.com.ar/feed', 'AR', 3, false, 7),
  ('The Tico Times', 'The Tico Times', 'https://ticotimes.net/feed', 'CR', 3, false, 7),
  ('The Haitian Times', 'The Haitian Times', 'https://haitiantimes.com/feed/', 'HT', 3, false, 7),
  ('The Gleaner — Jamaïque', 'The Gleaner', 'https://jamaica-gleaner.com/feed/rss.xml', 'JM', 3, false, 7),
  ('RTS — monde', 'RTS', 'https://www.rts.ch/info/monde?format=rss/news', 'CH', 4, false, 7),
  ('RTÉ — Irlande', 'RTÉ', 'https://www.rte.ie/feeds/rss/?index=/news/', 'IE', 4, false, 7),
  ('ERR — Estonie', 'ERR', 'https://news.err.ee/rss', 'EE', 4, false, 7),
  ('The Kyiv Independent', 'The Kyiv Independent', 'https://www.kyivindependent.com/news-archive/rss/', 'UA', 3, false, 7),
  ('Balkan Insight', 'Balkan Insight', 'https://balkaninsight.com/feed/', 'BA', 3, false, 7),
  ('Le Monde — culture', 'Le Monde', 'https://www.lemonde.fr/culture/rss_full.xml', 'FR', 4, false, 7),
  ('Le Monde — planète', 'Le Monde', 'https://www.lemonde.fr/planete/rss_full.xml', 'FR', 4, false, 7),
  ('franceinfo — monde', 'franceinfo', 'https://www.francetvinfo.fr/monde.rss', 'FR', 4, false, 7),
  ('franceinfo — sports', 'franceinfo', 'https://www.francetvinfo.fr/sports.rss', 'FR', 4, false, 7),
  ('franceinfo — santé', 'franceinfo', 'https://www.francetvinfo.fr/sante.rss', 'FR', 4, false, 7),
  ('franceinfo — économie', 'franceinfo', 'https://www.francetvinfo.fr/economie.rss', 'FR', 4, false, 7),
  ('BBC News — business', 'BBC News', 'https://feeds.bbci.co.uk/news/business/rss.xml', 'GB', 4, false, 7),
  ('BBC Sport', 'BBC News', 'https://feeds.bbci.co.uk/sport/rss.xml', 'GB', 4, false, 7),
  ('APS — Agence de presse sénégalaise', 'Agence de Presse Sénégalaise', 'https://www.aps.sn/feed/', 'SN', 4, true, 7),
  ('Actualite.cd — RDC', 'Actualite.cd', 'https://www.actualite.cd/rss.xml', 'CD', 3, false, 7),
  ('Radio Okapi — RDC', 'Radio Okapi', 'https://www.radiookapi.net/feed', 'CD', 4, false, 7),
  ('Sidwaya — Burkina Faso', 'Sidwaya', 'https://www.sidwaya.info/feed/', 'BF', 3, true, 7),
  ('Dabanga — Soudan', 'Dabanga', 'https://www.dabangasudan.org/en/feed', 'SD', 3, false, 7),
  ('Daily Maverick — Afrique du Sud', 'Daily Maverick', 'https://www.dailymaverick.co.za/dmrss/', 'ZA', 4, false, 7)
on conflict (url) do nothing;
insert into public.news_feeds (label, publisher, url, country, trust, official, garde_jours, theme) values
  ('franceinfo — environnement', 'franceinfo', 'https://www.francetvinfo.fr/environnement.rss', 'FR', 4, false, 7, 'Environnement'),
  ('Mongabay', 'Mongabay', 'https://news.mongabay.com/feed/', 'US', 4, false, 7, 'Environnement'),
  ('Space.com', 'Space.com', 'https://www.space.com/feeds/all', 'US', 4, false, 7, 'Espace'),
  ('NASA', 'NASA', 'https://www.nasa.gov/feed/', 'US', 5, false, 7, 'Espace'),
  ('Jeuxvideo.com', 'Jeuxvideo.com', 'https://www.jeuxvideo.com/rss/rss.xml', 'FR', 3, false, 7, 'Jeux vidéo'),
  ('Gamekult', 'Gamekult', 'https://www.gamekult.com/feed.xml', 'FR', 3, false, 7, 'Jeux vidéo'),
  ('IGN', 'IGN', 'https://feeds.feedburner.com/ign/all', 'US', 3, false, 7, 'Jeux vidéo'),
  ('Motor1 France', 'Motor1', 'https://fr.motor1.com/rss/news/all/', 'FR', 3, false, 7, 'Automobile'),
  ('Motor1', 'Motor1', 'https://www.motor1.com/rss/news/all/', 'US', 3, false, 7, 'Automobile'),
  ('AlloCiné', 'AlloCiné', 'https://www.allocine.fr/rss/news.xml', 'FR', 3, false, 7, 'Cinéma, séries et célébrités'),
  ('Le Monde — cinéma', 'Le Monde', 'https://www.lemonde.fr/cinema/rss_full.xml', 'FR', 4, false, 7, 'Cinéma, séries et célébrités'),
  ('Variety', 'Variety', 'https://variety.com/feed/', 'US', 4, false, 7, 'Cinéma, séries et célébrités'),
  ('The Hollywood Reporter', 'The Hollywood Reporter', 'https://www.hollywoodreporter.com/feed/', 'US', 4, false, 7, 'Cinéma, séries et célébrités'),
  ('NME', 'NME', 'https://www.nme.com/feed', 'GB', 3, false, 7, 'Musique'),
  ('Le Monde — musiques', 'Le Monde', 'https://www.lemonde.fr/musiques/rss_full.xml', 'FR', 4, false, 7, 'Musique'),
  ('Rolling Stone — musique', 'Rolling Stone', 'https://www.rollingstone.com/music/feed/', 'US', 3, false, 7, 'Musique'),
  ('Le Monde — livres', 'Le Monde', 'https://www.lemonde.fr/livres/rss_full.xml', 'FR', 4, false, 7, 'Livres'),
  ('The Guardian — livres', 'The Guardian', 'https://www.theguardian.com/books/rss', 'GB', 4, false, 7, 'Livres'),
  ('Connaissance des Arts', 'Connaissance des Arts', 'https://www.connaissancedesarts.com/feed/', 'FR', 4, false, 7, 'Arts et patrimoine'),
  ('Le Monde — arts', 'Le Monde', 'https://www.lemonde.fr/arts/rss_full.xml', 'FR', 4, false, 7, 'Arts et patrimoine'),
  ('Vogue France', 'Vogue', 'https://www.vogue.fr/feed/rss', 'FR', 3, false, 7, 'Mode et beauté'),
  ('WWD', 'WWD', 'https://wwd.com/feed/', 'US', 3, false, 7, 'Mode et beauté'),
  ('Le Monde — mode', 'Le Monde', 'https://www.lemonde.fr/m-mode/rss_full.xml', 'FR', 4, false, 7, 'Mode et beauté'),
  ('Le Monde — gastronomie', 'Le Monde', 'https://www.lemonde.fr/m-gastronomie/rss_full.xml', 'FR', 4, false, 7, 'Cuisine'),
  ('Air Journal', 'Air Journal', 'https://www.air-journal.fr/feed', 'FR', 3, false, 7, 'Voyage et transport'),
  ('TourMaG', 'TourMaG', 'https://www.tourmag.com/xml/syndication.rss', 'FR', 3, false, 7, 'Voyage et transport'),
  ('Le Monde — voyage', 'Le Monde', 'https://www.lemonde.fr/m-voyage/rss_full.xml', 'FR', 4, false, 7, 'Voyage et transport'),
  ('Le Monde — éducation', 'Le Monde', 'https://www.lemonde.fr/education/rss_full.xml', 'FR', 4, false, 7, 'Éducation'),
  ('Le Monde — campus', 'Le Monde', 'https://www.lemonde.fr/campus/rss_full.xml', 'FR', 4, false, 7, 'Éducation'),
  ('Agri Mutuel', 'Agri Mutuel', 'https://www.agri-mutuel.com/feed/', 'FR', 3, false, 7, 'Agriculture'),
  ('Le Monde — argent', 'Le Monde', 'https://www.lemonde.fr/argent/rss_full.xml', 'FR', 4, false, 7, 'Argent et vie pratique'),
  ('Cointelegraph', 'Cointelegraph', 'https://cointelegraph.com/rss', 'US', 3, false, 7, 'Cryptomonnaies'),
  ('CoinDesk', 'CoinDesk', 'https://www.coindesk.com/arc/outboundfeeds/rss/', 'US', 3, false, 7, 'Cryptomonnaies'),
  ('franceinfo — faits divers', 'franceinfo', 'https://www.francetvinfo.fr/faits-divers.rss', 'FR', 4, false, 7, 'Justice et faits divers'),
  ('Le Monde — police et justice', 'Le Monde', 'https://www.lemonde.fr/police-justice/rss_full.xml', 'FR', 4, false, 7, 'Justice et faits divers'),
  ('franceinfo — société', 'franceinfo', 'https://www.francetvinfo.fr/societe.rss', 'FR', 4, false, 7, 'Société'),
  ('Le Monde — société', 'Le Monde', 'https://www.lemonde.fr/societe/rss_full.xml', 'FR', 4, false, 7, 'Société'),
  ('Vatican News', 'Vatican News', 'https://www.vaticannews.va/fr.rss.xml', 'VA', 4, false, 7, 'Religions'),
  ('Saphirnews', 'Saphirnews', 'https://www.saphirnews.com/xml/syndication.rss', 'FR', 3, false, 7, 'Religions'),
  ('20 Minutes — insolite', '20 Minutes', 'https://www.20minutes.fr/feeds/rss-insolite.xml', 'FR', 3, false, 7, 'Insolite et découvertes'),
  ('franceinfo — découverte', 'franceinfo', 'https://www.francetvinfo.fr/decouverte.rss', 'FR', 4, false, 7, 'Insolite et découvertes'),
  ('Numerama', 'Numerama', 'https://www.numerama.com/feed/', 'FR', 3, false, 7, 'Sciences et technologie'),
  ('01net', '01net', 'https://www.01net.com/feed/', 'FR', 3, false, 7, 'Sciences et technologie'),
  ('Ars Technica', 'Ars Technica', 'https://feeds.arstechnica.com/arstechnica/index', 'US', 4, false, 7, 'Sciences et technologie'),
  ('franceinfo — internet', 'franceinfo', 'https://www.francetvinfo.fr/internet.rss', 'FR', 4, false, 7, 'Sciences et technologie'),
  ('Foot Mercato', 'Foot Mercato', 'https://www.footmercato.net/flux-rss', 'FR', 3, false, 7, 'Football'),
  ('L''Équipe — football', 'L''Équipe', 'https://dwh.lequipe.fr/api/edito/rss?path=/Football/', 'FR', 4, false, 7, 'Football'),
  ('BBC Sport — football', 'BBC News', 'https://feeds.bbci.co.uk/sport/football/rss.xml', 'GB', 4, false, 7, 'Football'),
  ('BBC Sport — Afrique', 'BBC News', 'https://feeds.bbci.co.uk/sport/africa/rss.xml', 'GB', 4, false, 7, 'Football'),
  ('L''Équipe', 'L''Équipe', 'https://dwh.lequipe.fr/api/edito/rss?path=/', 'FR', 4, false, 7, 'Sport'),
  ('Courrier international', 'Courrier international', 'https://www.courrierinternational.com/feed/all/rss.xml', 'FR', 4, false, 7, null)
on conflict (url) do nothing;

-- Recoupement plus léger : seules les nouvelles qui partagent un mot peu courant sont comparées. Même seuil de ressemblance.
create or replace function public.aura_news_recluster(p_days integer default 4) returns integer
language sql security definer set search_path = public, extensions, pg_temp set statement_timeout = '60s' as $$
  with recent as materialized (
    select i.id, lower(f.publisher) as media, lower(i.title) t, i.published_at, i.published_at > now() - interval '1 day' as neuve
    from public.news_items i join public.news_feeds f on f.id = i.feed_id where i.published_at > now() - make_interval(days => least(p_days, 3))),
  mots as materialized (select distinct r.id, r.neuve, x from recent r cross join lateral regexp_split_to_table(lower(unaccent(r.t)), '[^a-z0-9]+') x where length(x) >= 4),
  rares as materialized (select x from mots group by x having count(*) between 2 and 80),
  paires as (select distinct a.id a, b.id b from mots a join rares using (x) join mots b using (x) where a.neuve and a.id <> b.id),
  counts as (
    select r.id, 1 + count(distinct b.media) filter (where b.media <> r.media) as n
    from recent r left join (paires p join recent b on b.id = p.b) on p.a = r.id and b.published_at between r.published_at - interval '2 days' and r.published_at + interval '2 days' and similarity(r.t, b.t) >= 0.32
    where r.neuve group by r.id),
  upd as (update public.news_items i set corroboration = c.n from counts c where c.id = i.id and i.corroboration <> c.n returning 1)
  select count(*)::integer from upd;
$$;

create or replace function public.aura_purge_nouvelles() returns integer language sql security invoker set search_path = '' as $$
  with e as (delete from public.news_items i using public.news_feeds f where f.id = i.feed_id and f.garde_jours < 30 and i.published_at < now() - make_interval(days => f.garde_jours) returning 1) select count(*)::integer from e;
$$;
revoke all on function public.aura_purge_nouvelles() from public, anon, authenticated;
grant execute on function public.aura_purge_nouvelles() to service_role;
select cron.schedule('aura-purge-nouvelles', '52 3 * * *', $$select public.aura_purge_nouvelles()$$);
-- Les fils sont relevés par groupes : un passage toutes les dix minutes, chacun revient au bout d'une demi-heure.
select cron.alter_job(jobid, schedule := '*/10 * * * *') from cron.job where jobname = 'aura-veille';
