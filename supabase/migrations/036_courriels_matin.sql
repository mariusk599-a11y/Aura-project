-- E-mail du matin : chaque jour à 9 h 07 UTC, après la tournée des offres (5 h – 8 h 57).
select cron.unschedule('aura-courriels') where exists (select 1 from cron.job where jobname = 'aura-courriels');
select cron.schedule('aura-courriels', '7 9 * * *', $cron$
  select net.http_post(
    url := 'https://utqjakskdevnowxrqpyw.supabase.co/functions/v1/aura-emploi',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{"action":"courriels"}'::jsonb, timeout_milliseconds := 150000);
$cron$);
