-- AURA — durcissement de sécurité (suite à l'audit externe, adapté au schéma réel).
-- Aucun secret n'apparaît dans ce fichier : il est généré aléatoirement dans la base et rangé dans Vault.

-- 1) Limiteur de débit atomique (par IP, par compte, plafond global), réservé au serveur.
create table if not exists public.rate_hits (
  key text not null, bucket timestamptz not null, n int not null default 1,
  primary key (key, bucket)
);
alter table public.rate_hits enable row level security;   -- aucune politique : inaccessible aux clients
create or replace function public.hit_rate(p_key text, p_limit int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare b timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds); c int;
begin
  insert into public.rate_hits(key, bucket, n) values (left(p_key, 200), b, 1)
  on conflict (key, bucket) do update set n = public.rate_hits.n + 1 returning n into c;
  return c <= p_limit;
end $$;
revoke all on function public.hit_rate(text, int, int) from public, anon, authenticated;
grant execute on function public.hit_rate(text, int, int) to service_role;

-- 2) Secret des tâches planifiées, généré dans la base et conservé dans Vault (jamais affiché).
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'cron_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'cron_secret', 'Secret des tâches planifiées Aura');
  end if;
end $$;
create or replace function public.aura_cron_secret_ok(p_given text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(length(p_given) = 64 and p_given = (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret'), false);
$$;
revoke all on function public.aura_cron_secret_ok(text) from public, anon, authenticated;
grant execute on function public.aura_cron_secret_ok(text) to service_role;

-- La veille n'accepte plus la clé publique : seuls l'appel planifié (secret) et le serveur (clé de service) peuvent la lancer.
select cron.unschedule('aura-veille');
select cron.schedule('aura-veille', '*/30 * * * *', $cron$
  select net.http_post(
    url := 'https://utqjakskdevnowxrqpyw.supabase.co/functions/v1/aura-veille',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 120000);
$cron$);

-- 3) Mot de passe du serveur de modèles : dans Vault, jamais dans une table.
create or replace function public.aura_llm_server_set(p_url text, p_token text)
returns void language plpgsql security definer set search_path = '' as $$
declare sid uuid;
begin
  insert into public.app_settings(key, value, updated_at) values ('llm_server', jsonb_build_object('url', p_url), now())
    on conflict (key) do update set value = jsonb_build_object('url', p_url), updated_at = now();
  if p_token is not null then
    select id into sid from vault.secrets where name = 'llm_server_token';
    if sid is null then perform vault.create_secret(p_token, 'llm_server_token', 'Mot de passe du serveur de modèles Aura');
    else perform vault.update_secret(sid, p_token); end if;
  end if;
end $$;
create or replace function public.aura_llm_server_get()
returns jsonb language sql stable security definer set search_path = '' as $$
  select case when s.value ->> 'url' is null then null else jsonb_build_object('url', s.value ->> 'url',
    'token', coalesce((select decrypted_secret from vault.decrypted_secrets where name = 'llm_server_token'), s.value ->> 'token', '')) end
  from public.app_settings s where s.key = 'llm_server';
$$;
revoke all on function public.aura_llm_server_set(text, text), public.aura_llm_server_get() from public, anon, authenticated;
grant execute on function public.aura_llm_server_set(text, text), public.aura_llm_server_get() to service_role;

-- 4) Journal d'administration en ajout seul.
create or replace function public.aura_no_mutation() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'Le journal d''administration est en ajout seul.'; end $$;
drop trigger if exists admin_log_append_only on public.admin_log;
create trigger admin_log_append_only before update or delete on public.admin_log
  for each row execute function public.aura_no_mutation();

-- 5) Nettoyages planifiés : compteurs de débit, comptes invités inactifs depuis 30 jours.
select cron.schedule('aura-purge-debit', '*/15 * * * *', $$ delete from public.rate_hits where bucket < now() - interval '2 days' $$);
select cron.schedule('aura-purge-invites', '17 3 * * *', $$
  delete from auth.users u where u.is_anonymous and u.created_at < now() - interval '30 days'
    and not exists (select 1 from public.conversations c where c.user_id = u.id and c.updated_at > now() - interval '30 days');
$$);
