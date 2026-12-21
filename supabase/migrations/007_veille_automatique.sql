-- AURA — relevé automatique des fils d'actualité toutes les 30 minutes (pg_cron + pg_net).
-- Remplacez <PROJET> et <CLE_ANON_JWT> par l'identifiant du projet et sa clé publique « anon » (JWT) :
-- la fonction aura-veille ne lit que des flux publics, aucune clé secrète n'est nécessaire.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select cron.unschedule('aura-veille') where exists (select 1 from cron.job where jobname = 'aura-veille');
select cron.schedule('aura-veille', '*/30 * * * *', $$
  select net.http_post(
    url := 'https://<PROJET>.supabase.co/functions/v1/aura-veille',
    headers := '{"Content-Type": "application/json", "Authorization": "Bearer <CLE_ANON_JWT>"}'::jsonb,
    body := '{}'::jsonb,
    timeout_milliseconds := 60000);
$$);
