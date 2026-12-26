-- Revue de presse : économie, santé, sciences et technologie, culture et sport. Mêmes médias que ceux déjà suivis.
insert into public.news_feeds (label, publisher, url, country, trust, official) values
  ('France 24 — sports', 'France 24', 'https://www.france24.com/fr/sports/rss', 'FR', 4, false),
  ('France 24 — culture', 'France 24', 'https://www.france24.com/fr/culture/rss', 'FR', 4, false),
  ('France 24 — éco et tech', 'France 24', 'https://www.france24.com/fr/%C3%A9co-tech/rss', 'FR', 4, false),
  ('RFI — sports', 'Radio France Internationale', 'https://www.rfi.fr/fr/sports/rss', 'FR', 4, false),
  ('RFI — culture', 'Radio France Internationale', 'https://www.rfi.fr/fr/culture/rss', 'FR', 4, false),
  ('RFI — économie', 'Radio France Internationale', 'https://www.rfi.fr/fr/%C3%A9conomie/rss', 'FR', 4, false),
  ('RFI — sciences', 'Radio France Internationale', 'https://www.rfi.fr/fr/sciences/rss', 'FR', 4, false),
  ('Le Monde — santé', 'Le Monde', 'https://www.lemonde.fr/sante/rss_full.xml', 'FR', 4, false),
  ('Le Monde — pixels', 'Le Monde', 'https://www.lemonde.fr/pixels/rss_full.xml', 'FR', 4, false),
  ('BBC News — health', 'BBC News', 'https://feeds.bbci.co.uk/news/health/rss.xml', 'GB', 4, false)
on conflict (url) do nothing;
