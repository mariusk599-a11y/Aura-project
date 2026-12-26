-- Revue de presse par région : un fil par grande partie du monde, en français et en anglais. Mêmes médias reconnus que ceux déjà suivis, plus les deux radios publiques du Canada.
insert into public.news_feeds (label, publisher, url, country, trust, official) values
  ('France 24 — Amériques', 'France 24', 'https://www.france24.com/fr/ameriques/rss', 'FR', 4, false),
  ('France 24 — Asie-Pacifique', 'France 24', 'https://www.france24.com/fr/asie-pacifique/rss', 'FR', 4, false),
  ('France 24 — Europe', 'France 24', 'https://www.france24.com/fr/europe/rss', 'FR', 4, false),
  ('France 24 — Moyen-Orient', 'France 24', 'https://www.france24.com/fr/moyen-orient/rss', 'FR', 4, false),
  ('RFI — Amériques', 'Radio France Internationale', 'https://www.rfi.fr/fr/ameriques/rss', 'FR', 4, false),
  ('RFI — Asie-Pacifique', 'Radio France Internationale', 'https://www.rfi.fr/fr/asie-pacifique/rss', 'FR', 4, false),
  ('RFI — Europe', 'Radio France Internationale', 'https://www.rfi.fr/fr/europe/rss', 'FR', 4, false),
  ('RFI — Moyen-Orient', 'Radio France Internationale', 'https://www.rfi.fr/fr/moyen-orient/rss', 'FR', 4, false),
  ('BBC News — Africa', 'BBC News', 'https://feeds.bbci.co.uk/news/world/africa/rss.xml', 'GB', 4, false),
  ('BBC News — Asia', 'BBC News', 'https://feeds.bbci.co.uk/news/world/asia/rss.xml', 'GB', 4, false),
  ('BBC News — Europe', 'BBC News', 'https://feeds.bbci.co.uk/news/world/europe/rss.xml', 'GB', 4, false),
  ('BBC News — Latin America', 'BBC News', 'https://feeds.bbci.co.uk/news/world/latin_america/rss.xml', 'GB', 4, false),
  ('BBC News — Middle East', 'BBC News', 'https://feeds.bbci.co.uk/news/world/middle_east/rss.xml', 'GB', 4, false),
  ('BBC News — US & Canada', 'BBC News', 'https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml', 'GB', 4, false),
  ('CBC — Canada', 'CBC News', 'https://www.cbc.ca/webfeed/rss/rss-canada', 'CA', 4, false),
  ('Radio-Canada — grands titres', 'Radio-Canada', 'https://ici.radio-canada.ca/rss/4159', 'CA', 4, false)
on conflict (url) do nothing;
