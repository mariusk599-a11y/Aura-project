-- Veille emploi : alertes de chaque personne, offres trouvées chaque matin, profil de candidature (pour les lettres).
create table if not exists public.job_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  metier text not null check (length(metier) between 2 and 120),
  lieu text not null default '' check (length(lieu) <= 120),
  teletravail boolean not null default false,
  active boolean not null default true,
  last_run_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists job_alerts_user_idx on public.job_alerts (user_id);
create index if not exists job_alerts_run_idx on public.job_alerts (active, last_run_at);

create table if not exists public.job_offers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  alert_id uuid references public.job_alerts(id) on delete set null,
  title text not null check (length(title) <= 200),
  company text check (length(company) <= 160),
  location text check (length(location) <= 160),
  url text not null check (url ~ '^https://' and length(url) <= 1000),
  source text not null check (length(source) <= 60),
  snippet text check (length(snippet) <= 800),
  posted_at timestamptz,
  is_new boolean not null default true,
  saved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, url)
);
create index if not exists job_offers_user_idx on public.job_offers (user_id, created_at desc);

-- Offres en télétravail du jour (une seule récupération par jour pour tout le site).
create table if not exists public.remote_jobs_cache (
  day date primary key,
  jobs jsonb not null,
  fetched_at timestamptz not null default now()
);

alter table public.profiles add column if not exists job_profile text check (job_profile is null or length(job_profile) <= 3000);
grant update (job_profile) on public.profiles to authenticated;

alter table public.job_alerts enable row level security;
alter table public.job_offers enable row level security;
alter table public.remote_jobs_cache enable row level security;
drop policy if exists job_alerts_own on public.job_alerts;
create policy job_alerts_own on public.job_alerts for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists job_offers_own on public.job_offers;
create policy job_offers_own on public.job_offers for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists job_offers_own_update on public.job_offers;
create policy job_offers_own_update on public.job_offers for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists job_offers_own_delete on public.job_offers;
create policy job_offers_own_delete on public.job_offers for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.job_alerts, public.job_offers, public.remote_jobs_cache from anon, authenticated;
grant select on public.job_alerts to authenticated;
grant select, delete on public.job_offers to authenticated;
grant update (is_new, saved) on public.job_offers to authenticated;

-- Chaque matin, de 5 h à 8 h 50 UTC toutes les 10 minutes : les alertes pas encore traitées aujourd'hui, par lots.
select cron.unschedule('aura-emploi') where exists (select 1 from cron.job where jobname = 'aura-emploi');
select cron.schedule('aura-emploi', '7-57/10 5-8 * * *', $cron$
  select net.http_post(
    url := 'https://utqjakskdevnowxrqpyw.supabase.co/functions/v1/aura-emploi',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{"action":"tournee"}'::jsonb, timeout_milliseconds := 150000);
$cron$);
