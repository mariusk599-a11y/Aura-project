-- AURA — santé du système : taille de la base (pour le contrôle quotidien) et tâche planifiée « aura-sante » chaque matin.
create or replace function public.aura_db_size() returns bigint
language sql stable security definer set search_path = public, pg_temp as $$ select pg_database_size(current_database()) $$;
revoke all on function public.aura_db_size() from public, anon, authenticated;
grant execute on function public.aura_db_size() to service_role;

select cron.unschedule('aura-sante') where exists (select 1 from cron.job where jobname = 'aura-sante');
select cron.schedule('aura-sante', '41 5 * * *', $$
  select net.http_post(
    url := 'https://utqjakskdevnowxrqpyw.supabase.co/functions/v1/aura-sante',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 60000);
$$);
