-- Compétences d'Aura : fiches de méthode ouvertes selon la demande. Le contenu d'origine vient de competences/competences.json ;
-- l'administrateur peut modifier, désactiver ou ajouter des fiches (origine « admin », jamais écrasées par une mise à jour).
create table if not exists public.competences (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(id) <= 80),
  famille text not null check (famille in ('metiers','etudes','administration','creation','quotidien')),
  domaine text not null,
  titre text not null check (length(titre) between 3 and 140),
  mots_domaine text[] not null check (cardinality(mots_domaine) between 1 and 30),
  mots_methode text[] not null default '{}',
  fiche text not null check (length(fiche) between 40 and 4000),
  actif boolean not null default true,
  origine text not null default 'aura' check (origine in ('aura','admin')),
  modifie_le timestamptz not null default now()
);
alter table public.competences enable row level security;
revoke all on public.competences from anon, authenticated;
grant select, insert, update, delete on public.competences to service_role;

-- Index léger (mots seulement), gardé en mémoire par le serveur.
create or replace function public.aura_competences_index() returns jsonb language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_array(id, mots_domaine, mots_methode) order by id), '[]'::jsonb) from public.competences where actif
$$;
-- Ajoute ou met à jour les fiches d'origine sans toucher à celles que l'administrateur a modifiées ou désactivées.
create or replace function public.aura_competences_importer(p jsonb) returns integer language plpgsql security invoker set search_path = public as $$
declare n integer;
begin
  insert into public.competences (id, famille, domaine, titre, mots_domaine, mots_methode, fiche)
  select x->>'id', x->>'famille', x->>'domaine', x->>'titre',
    array(select jsonb_array_elements_text(x->'mots_domaine')), array(select jsonb_array_elements_text(x->'mots_methode')), x->>'fiche'
  from jsonb_array_elements(p) x
  on conflict (id) do update set famille = excluded.famille, domaine = excluded.domaine, titre = excluded.titre,
    mots_domaine = excluded.mots_domaine, mots_methode = excluded.mots_methode, fiche = excluded.fiche, modifie_le = now()
    where competences.origine = 'aura';
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.aura_competences_index(), public.aura_competences_importer(jsonb) from public, anon, authenticated;
grant execute on function public.aura_competences_index(), public.aura_competences_importer(jsonb) to service_role;
