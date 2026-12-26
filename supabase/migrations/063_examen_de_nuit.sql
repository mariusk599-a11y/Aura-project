-- Examen de nuit : dix questions posées à Aura comme par un visiteur, corrigées par des règles fixes. Résultats lus par la console seulement.
create table if not exists public.examens (
  id uuid primary key default gen_random_uuid(),
  debut timestamptz not null default now(), fin timestamptz,
  origine text not null default 'nuit' check (origine in ('nuit', 'console')),
  serie smallint not null check (serie between 0 and 9),
  etat text not null default 'en_cours' check (etat in ('en_cours', 'termine', 'incomplet')),
  position smallint not null default 0, verrou timestamptz,
  justes smallint not null default 0, notees smallint not null default 0,
  lignes jsonb not null default '[]'::jsonb, erreur text
);
create index if not exists examens_debut on public.examens (debut desc);
-- Un seul examen à la fois.
create unique index if not exists examens_un_seul on public.examens ((true)) where etat = 'en_cours';
alter table public.examens enable row level security;
revoke all on public.examens from public, anon, authenticated;
grant select, insert, update, delete on public.examens to service_role;

select cron.unschedule(jobname) from cron.job where jobname in ('aura-examen', 'aura-examen-suite');
select cron.schedule('aura-examen', '47 2 * * *', $$
  select net.http_post(url := 'https://utqjakskdevnowxrqpyw.supabase.co/functions/v1/aura-examen', body := '{"nouveau": true}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')));
$$);
-- Chaque minute, seulement pendant un examen : deux questions à la fois, pour rester sous les limites des services gratuits.
select cron.schedule('aura-examen-suite', '* * * * *', $$
  select net.http_post(url := 'https://utqjakskdevnowxrqpyw.supabase.co/functions/v1/aura-examen', body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')))
  where exists (select 1 from public.examens where etat = 'en_cours');
$$);
