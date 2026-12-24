-- Audit de la console : comptes, appareils, réseaux, activité et types de fichiers créés. Lecture seule, réservée au serveur.
-- Aucun contenu : ni texte des messages, ni titre de conversation ou de document, ni nom de fichier.

-- À qui appartient une plage d'adresses (données publiques iptoasn.com). Ce n'est pas une liste d'utilisateurs.
create table if not exists public.aura_reseaux (
  debut inet primary key, fin inet not null, asn bigint, pays text check (pays ~ '^[A-Z]{2}$'), operateur text, nature text check (nature in ('vpn', 'serveur', 'abonne')),
  vu_le timestamptz not null default now(), check (family(debut) = family(fin) and debut <= fin)
);
alter table public.aura_reseaux enable row level security;
revoke all on public.aura_reseaux from public, anon, authenticated;
grant select, insert, update, delete on public.aura_reseaux to service_role;

-- Connexions connues, avec leur réseau. « robot » : programme automatique, ou navigateur d'essai lancé depuis un serveur.
create or replace function public.aura_audit_sessions() returns table (user_id uuid, debut timestamptz, dernier timestamptz, agent text, ip text, pays text, operateur text, nature text, robot boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select s.user_id, s.created_at, greatest(s.created_at, s.refreshed_at at time zone 'UTC'), left(s.user_agent, 400), host(s.ip), r.pays, r.operateur, r.nature,
    coalesce(s.user_agent !~ '^Mozilla/' or s.user_agent ~* 'headless' or r.operateur ilike '%anthropic%' or (s.user_agent ~ 'X11; Linux' and r.nature = 'serveur'), false)
  from auth.sessions s
  left join lateral (select x.* from public.aura_reseaux x where family(x.debut) = family(s.ip) and x.debut <= s.ip order by x.debut desc limit 1) x0 on true
  left join public.aura_reseaux r on r.debut = x0.debut and r.fin >= s.ip
$$;

-- Adresses dont le réseau n'est pas encore connu (ou connu depuis plus de 60 jours).
create or replace function public.aura_audit_ips(p_max integer default 300) returns setof text
language sql stable security definer set search_path = public, pg_temp as $$
  select distinct host(s.ip) from auth.sessions s where s.ip is not null
    and not exists (select 1 from public.aura_reseaux r where family(r.debut) = family(s.ip) and s.ip between r.debut and r.fin and r.vu_le > now() - interval '60 days')
  limit least(greatest(p_max, 1), 1000)
$$;

-- Ce qui a été créé ou importé : la nature et la date seulement.
create or replace function public.aura_audit_creations(p_depuis timestamptz, p_user uuid default null) returns table (user_id uuid, origine text, genre text, octets bigint, le timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select d.user_id, 'document', coalesce(nullif(d.language, ''), d.kind), (select octet_length(v.content)::bigint from public.document_versions v where v.document_id = d.id and v.version = d.current_version), d.created_at
    from public.documents d where d.created_at >= p_depuis and (p_user is null or d.user_id = p_user)
  union all
  select f.user_id, 'importe', coalesce(nullif(f.mime_type, ''), 'inconnu'), f.size_bytes::bigint, f.created_at
    from public.files f where f.created_at >= p_depuis and (p_user is null or f.user_id = p_user)
  union all
  select split_part(o.name, '/', 1)::uuid, 'image', coalesce(o.metadata ->> 'mimetype', 'image'), (o.metadata ->> 'size')::bigint, o.created_at
    from storage.objects o where o.bucket_id = 'aura-files' and o.name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/images/' and o.created_at >= p_depuis and (p_user is null or split_part(o.name, '/', 1) = p_user::text)
  union all
  select m.user_id, 'reponse', lower(b[1]), null, m.created_at
    from public.messages m, regexp_matches(m.content, '(?:^|\n)```([A-Za-z0-9+#_-]{1,20})[^\n]*\n', 'g') b
    where m.role = 'assistant' and m.created_at >= p_depuis and (p_user is null or m.user_id = p_user)
$$;

-- Un compte par ligne, actif sur la période.
create or replace function public.aura_audit_base(p_jours integer, p_robots boolean) returns table (id uuid, email text, invite boolean, role text, cree_le timestamptz, dernier timestamptz, questions bigint, creations bigint,
  agent text, ip text, pays text, operateur text, nature text, connexions bigint, robot boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  with t as (select now() - make_interval(days => least(greatest(p_jours, 1), 3650)) as depuis),
  s as (select x.*, row_number() over (partition by x.user_id order by x.dernier desc) as rang, count(*) over (partition by x.user_id) as nb, bool_and(x.robot) over (partition by x.user_id) as tous from public.aura_audit_sessions() x),
  q as (select m.user_id, count(*) filter (where m.role = 'user' and m.created_at >= (select depuis from t)) as n, max(m.created_at) as le from public.messages m group by 1),
  c as (select k.user_id, count(*) as n from public.aura_audit_creations((select depuis from t)) k where k.origine <> 'importe' group by 1),
  tout as (select u.id, u.email::text as email, coalesce(u.is_anonymous, false) as invite, p.role, u.created_at as cree_le, greatest(u.created_at, s.dernier, q.le) as dernier, coalesce(q.n, 0) as questions, coalesce(c.n, 0) as creations,
      s.agent, s.ip, s.pays, s.operateur, s.nature, coalesce(s.nb, 0) as connexions, coalesce(u.is_anonymous, false) and coalesce(s.tous, false) as robot
    from auth.users u left join public.profiles p on p.id = u.id left join s on s.user_id = u.id and s.rang = 1 left join q on q.user_id = u.id left join c on c.user_id = u.id)
  select * from tout where tout.dernier >= (select depuis from t) and (p_robots or not tout.robot)
$$;

create or replace function public.aura_audit_synthese(p_jours integer, p_robots boolean) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with b as materialized (select * from public.aura_audit_base(p_jours, p_robots)),
  t as (select now() - make_interval(days => least(greatest(p_jours, 1), 3650)) as depuis),
  k as (select x.* from public.aura_audit_creations((select depuis from t)) x where x.user_id in (select b.id from b))
  select jsonb_build_object(
    'comptes', (select count(*) from b), 'inscrits', (select count(*) from b where not invite), 'invites', (select count(*) from b where invite),
    'nouveaux', (select count(*) from b where cree_le >= (select depuis from t)), 'questions', (select coalesce(sum(questions), 0) from b), 'vpn', (select count(*) from b where nature in ('vpn', 'serveur')),
    'creations', (select count(*) from k where origine <> 'importe'), 'robots', (select count(*) from public.aura_audit_base(p_jours, true) z where z.robot),
    'pays', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (select pays, count(*) n, count(*) filter (where nature in ('vpn', 'serveur')) vpn from b group by 1) x),
    'operateurs', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (select operateur, pays, nature, count(*) n from b where operateur is not null group by 1, 2, 3 order by 4 desc limit 15) x),
    'agents', (select coalesce(jsonb_agg(x), '[]') from (select agent, count(*) n from b group by 1) x),
    'types', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (select origine, genre, count(*) n, sum(octets) octets from k group by 1, 2) x),
    'jours', (select coalesce(jsonb_agg(x order by x.jour desc), '[]') from (select (m.created_at at time zone 'UTC')::date jour, count(*) filter (where m.role = 'user') questions, count(distinct m.user_id) comptes
      from public.messages m where m.created_at >= (select depuis from t) and m.user_id in (select b.id from b) group by 1 order by 1 desc limit 31) x))
$$;

create or replace function public.aura_audit_comptes(p_jours integer, p_robots boolean, p_recherche text, p_filtre text, p_limite integer, p_debut integer) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with b as materialized (select * from public.aura_audit_base(p_jours, p_robots) z where
    (coalesce(p_recherche, '') = '' or strpos(lower(concat_ws(' ', z.email, z.id::text, z.ip, z.operateur)), lower(p_recherche)) > 0 or z.pays = upper(p_recherche))
    and case p_filtre when 'inscrits' then not z.invite when 'invites' then z.invite when 'vpn' then z.nature in ('vpn', 'serveur') when 'createurs' then z.creations > 0 else true end)
  select jsonb_build_object('total', (select count(*) from b), 'comptes', (select coalesce(jsonb_agg(x order by x.dernier desc, x.id), '[]') from (select * from b order by dernier desc, id limit least(greatest(p_limite, 1), 500) offset greatest(p_debut, 0)) x))
$$;

create or replace function public.aura_audit_compte(p_user uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'connexions', (select coalesce(jsonb_agg(x order by x.dernier desc), '[]') from (select * from public.aura_audit_sessions() s where s.user_id = p_user order by s.dernier desc limit 50) x),
    'jours', (select coalesce(jsonb_agg(x order by x.jour desc), '[]') from (select (m.created_at at time zone 'UTC')::date jour, count(*) filter (where m.role = 'user') questions, min(m.created_at) premiere, max(m.created_at) derniere from public.messages m where m.user_id = p_user group by 1 order by 1 desc limit 31) x),
    'creations', (select coalesce(jsonb_agg(x order by x.le desc), '[]') from (select c.origine, c.genre, c.octets, c.le from public.aura_audit_creations('-infinity', p_user) c order by c.le desc limit 100) x),
    'conversations', (select count(*) from public.conversations c where c.user_id = p_user))
$$;

do $$ declare f text; begin
  foreach f in array array['aura_audit_sessions()', 'aura_audit_ips(integer)', 'aura_audit_creations(timestamptz, uuid)', 'aura_audit_base(integer, boolean)', 'aura_audit_synthese(integer, boolean)', 'aura_audit_comptes(integer, boolean, text, text, integer, integer)', 'aura_audit_compte(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
