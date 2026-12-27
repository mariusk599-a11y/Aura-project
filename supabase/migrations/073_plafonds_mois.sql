-- Plafonds du mois et part de texte déjà lue par le service (cache). Ajout seul : aucune donnée existante n'est modifiée.
-- Sans réglage « mois » dans la console, rien n'est compté ni limité : Aura se comporte comme avant.
create table if not exists public.usages_mois (
  mois date not null,
  user_id uuid references auth.users(id) on delete cascade,   -- vide : total de tout le site
  n integer not null default 0 check (n >= 0),
  unique nulls not distinct (mois, user_id)
);
create index if not exists usages_mois_personne on public.usages_mois (user_id);
alter table public.usages_mois enable row level security;
revoke all on public.usages_mois from public, anon, authenticated;
grant select, insert, update, delete on public.usages_mois to service_role;

-- Compte une demande si la personne ET le site ont encore de la place. Une demande refusée n'est pas comptée.
create or replace function public.aura_compter_mois(p_user uuid, p_max integer, p_site integer) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare m date := date_trunc('month', now() at time zone 'utc')::date; moi integer; tous integer;
begin
  if p_user is null or p_max < 1 or p_site < 1 then raise exception 'plafond_invalide'; end if;
  insert into public.usages_mois as t (mois, user_id, n) values (m, p_user, 1) on conflict (mois, user_id) do update set n = t.n + 1 where t.n < p_max returning t.n into moi;
  if moi is null then return jsonb_build_object('ok', false, 'raison', 'personne'); end if;
  insert into public.usages_mois as t (mois, user_id, n) values (m, null, 1) on conflict (mois, user_id) do update set n = t.n + 1 where t.n < p_site returning t.n into tous;
  if tous is null then
    update public.usages_mois set n = n - 1 where mois = m and user_id = p_user;
    return jsonb_build_object('ok', false, 'raison', 'site');
  end if;
  return jsonb_build_object('ok', true, 'personne', moi, 'site', tous);
end $$;
revoke all on function public.aura_compter_mois(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.aura_compter_mois(uuid, integer, integer) to service_role;

-- Bilan du mois pour la console : des nombres, jamais une personne.
create or replace function public.aura_bilan_mois() returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('total', coalesce(max(n) filter (where user_id is null), 0), 'personnes', count(user_id), 'record', coalesce(max(n) filter (where user_id is not null), 0))
  from public.usages_mois where mois = date_trunc('month', now() at time zone 'utc')::date;
$$;
revoke all on function public.aura_bilan_mois() from public, anon, authenticated;
grant execute on function public.aura_bilan_mois() to service_role;

create or replace function public.aura_purge_usages_mois() returns integer language sql security invoker set search_path = '' as $$
  with e as (delete from public.usages_mois where mois < (now() at time zone 'utc')::date - 100 returning 1) select count(*)::integer from e;
$$;
revoke all on function public.aura_purge_usages_mois() from public, anon, authenticated;
grant execute on function public.aura_purge_usages_mois() to service_role;

-- Texte que le service avait déjà lu : la part réutilisée se mesure au lieu de se supposer.
alter table public.mesures_modeles add column if not exists en_cache bigint not null default 0;
create or replace function public.aura_mesurer(m jsonb) returns void language sql security invoker set search_path = '' as $$
  insert into public.mesures_modeles as t (metier, fournisseur, modele, ok, coupe, quota, panne, lent, vide, premier_ms, total_ms, entree, sortie, en_cache, cout_usd)
  select m->>'metier', m->>'fournisseur', left(m->>'modele', 120),
    (i = 'ok')::int, (i = 'coupe')::int, (i = 'quota')::int, (i = 'panne')::int, (i = 'lent')::int, (i = 'vide')::int,
    case when i in ('ok', 'coupe') then least(greatest(coalesce((m->>'premier')::numeric, 0), 0), 600000)::bigint else 0 end,
    case when i in ('ok', 'coupe') then least(greatest(coalesce((m->>'total')::numeric, 0), 0), 600000)::bigint else 0 end,
    greatest(coalesce((m->>'entree')::numeric, 0), 0)::bigint, greatest(coalesce((m->>'sortie')::numeric, 0), 0)::bigint,
    least(greatest(coalesce((m->>'cache')::numeric, 0), 0), greatest(coalesce((m->>'entree')::numeric, 0), 0))::bigint, greatest(coalesce((m->>'cout')::numeric, 0), 0)
  from (select m->>'issue' as i) x where i in ('ok', 'coupe', 'quota', 'panne', 'lent', 'vide')
  on conflict (jour, metier, fournisseur, modele) do update set
    ok = t.ok + excluded.ok, coupe = t.coupe + excluded.coupe, quota = t.quota + excluded.quota, panne = t.panne + excluded.panne, lent = t.lent + excluded.lent, vide = t.vide + excluded.vide,
    premier_ms = t.premier_ms + excluded.premier_ms, total_ms = t.total_ms + excluded.total_ms, entree = t.entree + excluded.entree, sortie = t.sortie + excluded.sortie, en_cache = t.en_cache + excluded.en_cache, cout_usd = t.cout_usd + excluded.cout_usd;
$$;

-- Même résultat qu'avant, plus le texte réutilisé et la dépense du mois.
create or replace function public.aura_mesures(jours integer default 7) returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'lignes', coalesce((select jsonb_agg(l) from (
      select metier, fournisseur, modele, sum(ok) ok, sum(coupe) coupe, sum(quota) quota, sum(panne) panne, sum(lent) lent, sum(vide) vide,
        sum(premier_ms) premier_ms, sum(total_ms) total_ms, sum(entree) entree, sum(sortie) sortie, sum(en_cache) en_cache, sum(cout_usd) cout_usd
      from public.mesures_modeles where jour > (now() at time zone 'utc')::date - least(greatest(jours, 1), 90) group by 1, 2, 3 order by 1, sum(ok) desc) l), '[]'::jsonb),
    'notes', coalesce((select jsonb_agg(n) from (
      select btrim(split_part(q->>'modele', '·', 2)) modele, count(*) notees, count(*) filter (where (q->>'ok')::boolean) justes
      from public.examens e cross join lateral jsonb_array_elements(e.lignes) q
      where e.debut > now() - interval '30 days' and q->>'ok' is not null and q->>'modele' like '%·%' group by 1) n), '[]'::jsonb),
    'depense_jour', coalesce((select sum(cout_usd) from public.mesures_modeles where jour = (now() at time zone 'utc')::date), 0),
    'depense_mois', coalesce((select sum(cout_usd) from public.mesures_modeles where jour >= date_trunc('month', now() at time zone 'utc')::date), 0));
$$;
select cron.schedule('aura-purge-usages-mois', '48 3 1 * *', $$select public.aura_purge_usages_mois()$$);
