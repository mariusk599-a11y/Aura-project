-- AURA — console d'administration : réglages modifiables sans redéploiement, premier administrateur, journal.
-- Toutes les actions d'administration passent par la fonction Edge « aura-admin », qui vérifie le rôle admin.

-- Réglages de l'exploitation (lus par aura-ask, mis en cache une minute).
create table if not exists public.app_settings (
  key text primary key check (key ~ '^[a-z_]{2,40}$'),
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
insert into public.app_settings (key, value) values
  ('free_per_day', '3'),                       -- questions gratuites par jour
  ('daily_free_budget_usd', '8'),              -- plafond de dépense du gratuit par jour (0 = sans plafond)
  ('model', '"claude-opus-5-5"'),              -- modèle principal
  ('free_model', '""'),                        -- modèle des questions gratuites ("" = le même)
  ('max_per_minute', '8'),                     -- limite anti-abus par utilisateur
  ('web_search', 'true'),                      -- recherche web activée
  ('maintenance', '{"active": false, "message": ""}'),
  ('banner', '""')                             -- message affiché en haut de l'application ("" = aucun)
on conflict (key) do nothing;
alter table public.app_settings enable row level security;
-- L'application lit seulement ce qui doit s'afficher : bandeau, maintenance, quota gratuit.
create policy app_settings_public on public.app_settings for select to anon, authenticated using (key in ('banner', 'maintenance', 'free_per_day'));

-- Le profil : l'utilisateur modifie ses préférences, jamais son rôle.
drop policy if exists profiles_own_update on public.profiles;
create policy profiles_own_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke update on public.profiles from anon, authenticated;
grant update (display_name, locale, voice_enabled, memory_enabled, proactive_enabled, private_docs_enabled) on public.profiles to authenticated;

-- Journal des actions d'administration (traçabilité).
create table if not exists public.admin_log (
  id bigserial primary key,
  admin_id uuid references auth.users(id) on delete set null,
  action text not null,
  detail jsonb,
  created_at timestamptz not null default now()
);
alter table public.admin_log enable row level security;

-- Premier administrateur : tant qu'il n'existe aucun admin, le premier compte e-mail CONFIRMÉ qui le demande le devient.
-- Ensuite, seuls les administrateurs peuvent en nommer d'autres (via la console).
create or replace function public.aura_claim_admin() returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare u auth.users%rowtype;
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  perform pg_advisory_xact_lock(424242);
  if exists (select 1 from public.profiles where role = 'admin') then
    if exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') then return 'deja_admin'; end if;
    raise exception 'Un administrateur existe déjà : demandez-lui de vous ajouter.';
  end if;
  select * into u from auth.users where id = auth.uid();
  if coalesce(u.is_anonymous, false) or u.email is null or u.email_confirmed_at is null then
    raise exception 'Confirmez d''abord votre adresse e-mail (lien reçu par e-mail).';
  end if;
  update public.profiles set role = 'admin' where id = auth.uid();
  insert into public.admin_log (admin_id, action, detail) values (auth.uid(), 'premier_admin', jsonb_build_object('email', u.email));
  return 'ok';
end $$;
revoke all on function public.aura_claim_admin() from public, anon;
grant execute on function public.aura_claim_admin() to authenticated;

-- Liste des utilisateurs avec solde, pour la console (serveur uniquement).
create or replace function public.aura_admin_users(p_query text default null, p_limit integer default 50)
returns table (id uuid, email text, is_anonymous boolean, role text, created_at timestamptz, last_sign_in_at timestamptz, paid integer, questions bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  select u.id, u.email::text, coalesce(u.is_anonymous, false), p.role, u.created_at, u.last_sign_in_at,
    greatest(0, coalesce((select sum(delta) from public.credit_ledger l where l.user_id = u.id and (l.expires_at is null or l.expires_at > now())), 0))::integer,
    (select count(*) from public.messages m where m.user_id = u.id and m.role = 'assistant')
  from auth.users u left join public.profiles p on p.id = u.id
  where p_query is null or p_query = '' or u.email ilike '%' || p_query || '%' or u.id::text = p_query
  order by u.created_at desc limit least(greatest(p_limit, 1), 200);
$$;
revoke all on function public.aura_admin_users(text, integer) from public, anon, authenticated;
grant execute on function public.aura_admin_users(text, integer) to service_role;
