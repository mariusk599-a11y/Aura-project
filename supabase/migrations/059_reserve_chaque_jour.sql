-- Relevé quotidien de la réserve d'apprentissage, à 04 h 23 UTC (même mécanisme que « aura-sante »).
select cron.unschedule('aura-reserve') where exists (select 1 from cron.job where jobname = 'aura-reserve');
select cron.schedule('aura-reserve', '23 4 * * *', $$
  select net.http_post(
    url := 'https://utqjakskdevnowxrqpyw.supabase.co/functions/v1/aura-reserve',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 120000);
$$);
