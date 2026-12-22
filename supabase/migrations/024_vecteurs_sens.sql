-- AURA — recherche par le sens : la tâche « aura-vecteurs » calcule, chaque minute, les vecteurs des passages qui n'en ont pas
-- (Cloudflare Workers AI, modèle bge-m3, 1024 dimensions). Appel protégé par le secret des tâches planifiées (Vault).
create index if not exists knowledge_chunks_sans_vecteur on public.knowledge_chunks (id) where embedding is null;
select cron.unschedule('aura-vecteurs') where exists (select 1 from cron.job where jobname = 'aura-vecteurs');
select cron.schedule('aura-vecteurs', '* * * * *', $cron$
  select net.http_post(
    url := 'https://utqjakskdevnowxrqpyw.supabase.co/functions/v1/aura-vecteurs',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 60000)
  where exists (select 1 from public.knowledge_chunks where embedding is null);
$cron$);
