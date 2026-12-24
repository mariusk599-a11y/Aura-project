-- Sauvegarde chaque dimanche à 2 h 07 (heure d'Abidjan), continuée minute par minute, trois copies gardées par la fonction « aura-sauvegarde ».
alter table public.sauvegardes add column if not exists verrou timestamptz;          -- un seul appel copie à la fois
alter table public.sauvegardes add column if not exists telechargee_le timestamptz;  -- dernière copie mise à l'abri hors de Supabase
grant delete on public.sauvegardes to service_role;

select cron.unschedule(jobname) from cron.job where jobname in ('aura-sauvegarde', 'aura-sauvegarde-suite');
select cron.schedule('aura-sauvegarde', '7 2 * * 0', $$
  select net.http_post(url := 'https://utqjakskdevnowxrqpyw.supabase.co/functions/v1/aura-sauvegarde', body := '{"nouvelle": true}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')));
$$);
select cron.schedule('aura-sauvegarde-suite', '* * * * *', $$
  select net.http_post(url := 'https://utqjakskdevnowxrqpyw.supabase.co/functions/v1/aura-sauvegarde', body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')))
  where exists (select 1 from public.sauvegardes where etat = 'en_cours');
$$);
