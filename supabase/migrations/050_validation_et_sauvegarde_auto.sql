-- 1) Validation par une personne, à partir d'une source reconnue. 2) Sauvegarde automatique chaque semaine. Rien n'est supprimé.
alter table public.aura_skill_sources add column if not exists organisme text check (length(organisme) between 2 and 120);
alter table public.aura_skill_sources add column if not exists extrait text check (length(extrait) between 10 and 400);
alter table public.aura_skill_sources add column if not exists confirme text check (length(confirme) between 5 and 300);

-- Range les preuves du lot sur la version 1 des briques. Une preuve déjà rangée n'est jamais réécrite ; une brique modifiée depuis devra être ressourcée.
create or replace function public.aura_skill_ajouter_sources(p jsonb, p_verifie_le date) returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer;
begin
  insert into public.aura_skill_sources (skill_id, version, titre, url, licence, verifie_le, organisme, extrait, confirme)
    select c.id, 1, x->>'titre', x->>'url', x->>'licence', p_verifie_le, x->>'organisme', x->>'extrait', x->>'confirme'
    from jsonb_array_elements(p) x join public.aura_skill_catalog c on c.id = x->>'id' and c.version = 1
  on conflict (skill_id, version, url) do nothing;
  get diagnostics n = row_count; return n;
end $$;

-- L'avis d'une personne et ses conséquences, en une seule fois. p_version : celle que la personne a réellement lue.
create or replace function public.aura_skill_avis(p_id text, p_version integer, p_relecteur uuid, p_avis text, p_motif text) returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.aura_skill_catalog%rowtype;
begin
  select * into s from public.aura_skill_catalog where id = p_id for update;
  if not found then raise exception 'competence_introuvable'; end if;
  if s.version is distinct from p_version then raise exception 'version_modifiee'; end if;
  if s.statut <> 'EN_VALIDATION' then raise exception 'deja_traitee'; end if;
  insert into public.aura_skill_reviews (skill_id, version, relecteur, avis, motif) values (s.id, s.version, p_relecteur, p_avis, btrim(p_motif));
  if p_avis = 'favorable' then
    perform public.aura_skill_changer_statut(s.id, 'VALIDEE', p_relecteur::text, p_motif);
    return public.aura_skill_changer_statut(s.id, 'PUBLIEE', p_relecteur::text, p_motif);
  end if;
  return public.aura_skill_changer_statut(s.id, 'REFUSEE', p_relecteur::text, p_motif);
end $$;

-- Revenir sur un avis : la fiche repasse en validation, l'ancien avis reste dans l'historique.
create or replace function public.aura_skill_reouvrir(p_id text, p_auteur uuid) returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare st text; m text := 'Avis repris par la personne';
begin
  select statut into st from public.aura_skill_catalog where id = p_id for update;
  if st = 'PUBLIEE' then perform public.aura_skill_changer_statut(p_id, 'SUSPENDUE', p_auteur::text, m);
  elsif st = 'REFUSEE' then perform public.aura_skill_changer_statut(p_id, 'BROUILLON', p_auteur::text, m);
  else raise exception 'rien_a_reprendre'; end if;
  return public.aura_skill_changer_statut(p_id, 'EN_VALIDATION', p_auteur::text, m);
end $$;

-- Ce que la console montre : la brique, sa source et l'avis donné.
create or replace function public.aura_skill_a_valider() returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nom', c.nom, 'famille', c.famille, 'version', c.version, 'statut', c.statut, 'risque', c.risque, 'contenu', v.contenu, 'sources', s.liste) order by c.id), '[]')
  from public.aura_skill_catalog c join public.aura_skill_versions v on v.skill_id = c.id and v.version = c.version
  join lateral (select jsonb_agg(jsonb_build_object('organisme', x.organisme, 'titre', x.titre, 'url', x.url, 'extrait', x.extrait, 'confirme', x.confirme, 'verifie_le', x.verifie_le) order by x.id) liste
    from public.aura_skill_sources x where x.skill_id = c.id and x.version = c.version) s on s.liste is not null
$$;
revoke all on function public.aura_skill_ajouter_sources(jsonb, date), public.aura_skill_avis(text, integer, uuid, text, text), public.aura_skill_reouvrir(text, uuid), public.aura_skill_a_valider() from public, anon, authenticated;
grant execute on function public.aura_skill_ajouter_sources(jsonb, date), public.aura_skill_avis(text, integer, uuid, text, text), public.aura_skill_reouvrir(text, uuid), public.aura_skill_a_valider() to service_role;
