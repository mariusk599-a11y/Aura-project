-- Index compact des compétences : chaque liste de mots n'est envoyée qu'une fois (6 000 fiches, 200 domaines, 150 méthodes).
create or replace function public.aura_competences_index() returns jsonb language sql stable security invoker set search_path = public as $$
  with a as (
    select id, mots_domaine, mots_methode, dense_rank() over (order by mots_domaine) - 1 as d, dense_rank() over (order by mots_methode) - 1 as m
    from public.competences where actif
  )
  select jsonb_build_object(
    'd', coalesce((select jsonb_agg(to_jsonb(x.mots_domaine) order by x.d) from (select distinct d, mots_domaine from a) x), '[]'::jsonb),
    'm', coalesce((select jsonb_agg(to_jsonb(x.mots_methode) order by x.m) from (select distinct m, mots_methode from a) x), '[]'::jsonb),
    'c', coalesce((select jsonb_agg(jsonb_build_array(id, d, m) order by id) from a), '[]'::jsonb))
$$;
revoke all on function public.aura_competences_index() from public, anon, authenticated;
grant execute on function public.aura_competences_index() to service_role;
