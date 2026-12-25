-- Réserve d'apprentissage : textes publics officiels, librement réutilisables, relevés chaque jour pour entraîner le modèle Aura.
-- Séparée de la bibliothèque : elle ne sert jamais directement aux réponses. Réservée au serveur (console d'administration).
create table if not exists public.reserve_sources (
  id text primary key check (id ~ '^[a-z0-9-]{2,30}$'),
  nom text not null, langue text not null check (langue in ('fr', 'en')),
  licence text not null, licence_url text not null check (licence_url like 'https://%'),
  actif boolean not null default true,
  releve_le timestamptz, erreur text
);
create table if not exists public.reserve_textes (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references public.reserve_sources(id),
  url text not null unique check (url like 'https://%'),
  titre text not null check (length(titre) between 5 and 300),
  contenu text not null check (length(contenu) between 400 and 8000),
  publie_le timestamptz not null, ajoute_le timestamptz not null default now(),
  ecarte boolean not null default false
);
create index if not exists reserve_textes_source_idx on public.reserve_textes (source_id);
create index if not exists reserve_textes_ajoute_idx on public.reserve_textes (ajoute_le desc);
alter table public.reserve_sources enable row level security;   -- aucune politique : réservé au serveur
alter table public.reserve_textes enable row level security;
revoke all on public.reserve_sources, public.reserve_textes from public, anon, authenticated;
grant all on public.reserve_sources, public.reserve_textes to service_role;

insert into public.reserve_sources (id, nom, langue, licence, licence_url) values
  ('commission-ue', 'Commission européenne', 'fr', 'CC BY 4.0 (© Union européenne)', 'https://commission.europa.eu/legal-notice_fr'),
  ('nasa', 'NASA', 'en', 'Textes de la NASA, sans droit d''auteur aux États-Unis', 'https://www.nasa.gov/nasa-brand-center/images-and-media/'),
  ('gov-uk', 'GOV.UK', 'en', 'Open Government Licence v3.0 (© Crown copyright)', 'https://www.gov.uk/help/terms-conditions')
on conflict (id) do nothing;
