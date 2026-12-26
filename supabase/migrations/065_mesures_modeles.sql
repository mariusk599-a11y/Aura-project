-- Mesures des modèles : un total par jour, métier et modèle. Ajout seul, aucune table existante n'est modifiée.
-- Rien de la conversation ni de la personne n'est gardé. Lu et écrit par le serveur seul.
create table if not exists public.mesures_modeles (
  jour date not null default (now() at time zone 'utc')::date,
  metier text not null check (metier ~ '^[a-z]{2,20}$'),
  fournisseur text not null check (length(fournisseur) between 1 and 40),
  modele text not null check (length(modele) between 1 and 120),
  ok integer not null default 0, coupe integer not null default 0, quota integer not null default 0,
  panne integer not null default 0, lent integer not null default 0, vide integer not null default 0,
  premier_ms bigint not null default 0, total_ms bigint not null default 0,
  entree bigint not null default 0, sortie bigint not null default 0,
  cout_usd numeric(12, 6) not null default 0,
  primary key (jour, metier, fournisseur, modele)
);
alter table public.mesures_modeles enable row level security;
revoke all on public.mesures_modeles from public, anon, authenticated;
grant select, insert, update, delete on public.mesures_modeles to service_role;

create or replace function public.aura_mesurer(m jsonb) returns void language sql security invoker set search_path = '' as $$
  insert into public.mesures_modeles as t (metier, fournisseur, modele, ok, coupe, quota, panne, lent, vide, premier_ms, total_ms, entree, sortie, cout_usd)
  select m->>'metier', m->>'fournisseur', left(m->>'modele', 120),
    (i = 'ok')::int, (i = 'coupe')::int, (i = 'quota')::int, (i = 'panne')::int, (i = 'lent')::int, (i = 'vide')::int,
    case when i in ('ok', 'coupe') then least(greatest(coalesce((m->>'premier')::numeric, 0), 0), 600000)::bigint else 0 end,
    case when i in ('ok', 'coupe') then least(greatest(coalesce((m->>'total')::numeric, 0), 0), 600000)::bigint else 0 end,
    greatest(coalesce((m->>'entree')::numeric, 0), 0)::bigint, greatest(coalesce((m->>'sortie')::numeric, 0), 0)::bigint, greatest(coalesce((m->>'cout')::numeric, 0), 0)
  from (select m->>'issue' as i) x where i in ('ok', 'coupe', 'quota', 'panne', 'lent', 'vide')
  on conflict (jour, metier, fournisseur, modele) do update set
    ok = t.ok + excluded.ok, coupe = t.coupe + excluded.coupe, quota = t.quota + excluded.quota, panne = t.panne + excluded.panne, lent = t.lent + excluded.lent, vide = t.vide + excluded.vide,
    premier_ms = t.premier_ms + excluded.premier_ms, total_ms = t.total_ms + excluded.total_ms, entree = t.entree + excluded.entree, sortie = t.sortie + excluded.sortie, cout_usd = t.cout_usd + excluded.cout_usd;
$$;
revoke all on function public.aura_mesurer(jsonb) from public, anon, authenticated;
grant execute on function public.aura_mesurer(jsonb) to service_role;

-- Totaux récents, notes des examens (30 jours) et dépense du jour.
create or replace function public.aura_mesures(jours integer default 7) returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'lignes', coalesce((select jsonb_agg(l) from (
      select metier, fournisseur, modele, sum(ok) ok, sum(coupe) coupe, sum(quota) quota, sum(panne) panne, sum(lent) lent, sum(vide) vide,
        sum(premier_ms) premier_ms, sum(total_ms) total_ms, sum(entree) entree, sum(sortie) sortie, sum(cout_usd) cout_usd
      from public.mesures_modeles where jour > (now() at time zone 'utc')::date - least(greatest(jours, 1), 90) group by 1, 2, 3 order by 1, sum(ok) desc) l), '[]'::jsonb),
    'notes', coalesce((select jsonb_agg(n) from (
      select btrim(split_part(q->>'modele', '·', 2)) modele, count(*) notees, count(*) filter (where (q->>'ok')::boolean) justes
      from public.examens e cross join lateral jsonb_array_elements(e.lignes) q
      where e.debut > now() - interval '30 days' and q->>'ok' is not null and q->>'modele' like '%·%' group by 1) n), '[]'::jsonb),
    'depense_jour', coalesce((select sum(cout_usd) from public.mesures_modeles where jour = (now() at time zone 'utc')::date), 0));
$$;
revoke all on function public.aura_mesures(integer) from public, anon, authenticated;
grant execute on function public.aura_mesures(integer) to service_role;

-- Conservation : 90 jours.
create or replace function public.aura_purge_mesures() returns integer language sql security invoker set search_path = '' as $$
  with e as (delete from public.mesures_modeles where jour < (now() at time zone 'utc')::date - 90 returning 1) select count(*)::integer from e;
$$;
revoke all on function public.aura_purge_mesures() from public, anon, authenticated;
grant execute on function public.aura_purge_mesures() to service_role;
select cron.schedule('aura-purge-mesures', '37 3 * * *', $$select public.aura_purge_mesures()$$);
