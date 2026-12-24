-- Avis des professionnels sur les briques à risque élevé. Ajouts seulement : rien n'est supprimé.
-- Le nom vit uniquement dans cette table, jamais dans les avis ni l'historique (qui ne s'effacent pas) : on peut donc le retirer sur demande.
create table if not exists public.aura_skill_professionnels (
  id uuid primary key default gen_random_uuid(),
  nom text check (length(nom) between 3 and 120),
  metier text not null check (length(metier) between 3 and 120),
  pays text not null check (length(pays) between 2 and 80),
  groupe text not null check (groupe ~ '^[0-9]{2}$'),
  saisi_par uuid not null references public.profiles(id),
  accord_le timestamptz not null default now(),
  retire_le timestamptz,
  check (nom is not null or retire_le is not null)
);
alter table public.aura_skill_professionnels enable row level security;
revoke all on public.aura_skill_professionnels from public, anon, authenticated, service_role;
grant select on public.aura_skill_professionnels to service_role;
alter table public.aura_skill_reviews add column if not exists professionnel uuid references public.aura_skill_professionnels(id);
create index if not exists aura_skill_reviews_pro on public.aura_skill_reviews (professionnel) where professionnel is not null;

-- Avis qui comptent aujourd'hui : le dernier de chaque personne, sans ceux qui ont été retirés.
create or replace function public.aura_skill_avis_actifs(p_id text, p_version integer) returns table (avis text, specialite text, professionnel uuid) language sql stable security definer set search_path = public, pg_temp as $$
  select distinct on (r.relecteur, r.professionnel) r.avis, r.specialite, r.professionnel
  from public.aura_skill_reviews r left join public.aura_skill_professionnels p on p.id = r.professionnel
  where r.skill_id = p_id and r.version = p_version and p.retire_le is null
  order by r.relecteur, r.professionnel, r.id desc
$$;

-- Même règles qu'avant (049), en lisant les avis actifs.
create or replace function public.aura_skill_changer_statut(p_id text, p_vers text, p_auteur text, p_motif text) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare s public.aura_skill_catalog%rowtype;
begin
  if length(coalesce(btrim(p_motif), '')) < 5 or coalesce(btrim(p_auteur), '') = '' then raise exception 'motif_et_auteur_obligatoires'; end if;
  select * into s from public.aura_skill_catalog where id = p_id for update;
  if not found then raise exception 'competence_introuvable'; end if;
  if not coalesce(p_vers = any (case s.statut
    when 'BROUILLON' then array['EN_VALIDATION', 'ARCHIVEE']
    when 'EN_VALIDATION' then array['VALIDEE', 'REFUSEE', 'BROUILLON']
    when 'REFUSEE' then array['BROUILLON', 'ARCHIVEE']
    when 'VALIDEE' then array['PUBLIEE', 'EN_VALIDATION']
    when 'PUBLIEE' then array['SUSPENDUE', 'OBSOLETE']
    when 'SUSPENDUE' then array['EN_VALIDATION', 'OBSOLETE']
    when 'OBSOLETE' then array['ARCHIVEE'] else array[]::text[] end), false) then raise exception 'passage_interdit: % vers %', s.statut, p_vers; end if;
  if p_vers in ('VALIDEE', 'PUBLIEE') then
    if not s.controle_auto then raise exception 'controle_automatique_manquant'; end if;
    if not exists (select 1 from public.aura_skill_sources x where x.skill_id = s.id and x.version = s.version) then raise exception 'source_manquante'; end if;
    if exists (select 1 from public.aura_skill_avis_actifs(s.id, s.version) d where d.avis = 'defavorable') then raise exception 'avis_defavorable'; end if;
    if not exists (select 1 from public.aura_skill_avis_actifs(s.id, s.version) d where d.avis = 'favorable' and (s.risque in ('faible', 'modere') or d.specialite is not null)) then raise exception 'revue_humaine_manquante'; end if;
  end if;
  update public.aura_skill_catalog set statut = p_vers, modifie_le = now() where id = s.id;
  insert into public.aura_skill_audit_logs (skill_id, version, de, vers, auteur, motif) values (s.id, s.version, s.statut, p_vers, p_auteur, left(btrim(p_motif), 1000));
  return p_vers;
end $$;

-- La validation en groupe ne montre plus que les risques faibles et modérés : le reste passe par un professionnel.
create or replace function public.aura_skill_a_valider() returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nom', c.nom, 'famille', c.famille, 'version', c.version, 'statut', c.statut, 'risque', c.risque, 'contenu', v.contenu, 'sources', s.liste) order by c.id), '[]')
  from public.aura_skill_catalog c join public.aura_skill_versions v on v.skill_id = c.id and v.version = c.version
  join lateral (select jsonb_agg(jsonb_build_object('organisme', x.organisme, 'titre', x.titre, 'url', x.url, 'extrait', x.extrait, 'confirme', x.confirme, 'verifie_le', x.verifie_le) order by x.id) liste
    from public.aura_skill_sources x where x.skill_id = c.id and x.version = c.version) s on s.liste is not null
  where c.risque in ('faible', 'modere')
$$;

-- Une personne du métier, plusieurs fiches. Chaque fiche réussit ou échoue seule ; si aucune ne passe, la personne n'est pas gardée.
create or replace function public.aura_revue_pro_enregistrer(p_auteur uuid, p_pro uuid, p_groupe text, p_nom text, p_metier text, p_pays text, p_avis jsonb) returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare pro public.aura_skill_professionnels%rowtype; s public.aura_skill_catalog%rowtype; a jsonb; res jsonb := '[]'; ok int := 0; m text; st text;
begin
  if p_pro is null then
    insert into public.aura_skill_professionnels (nom, metier, pays, groupe, saisi_par) values (btrim(p_nom), btrim(p_metier), btrim(p_pays), p_groupe, p_auteur) returning * into pro;
  else
    select * into pro from public.aura_skill_professionnels where id = p_pro and retire_le is null and groupe = p_groupe for update;
    if not found then raise exception 'personne_introuvable'; end if;
  end if;
  for a in select * from jsonb_array_elements(p_avis) loop
    begin
      select * into s from public.aura_skill_catalog where id = a->>'id' for update;
      if not found or s.risque in ('faible', 'modere') then raise exception 'competence_introuvable'; end if;
      if s.version is distinct from (a->>'version')::int then raise exception 'version_modifiee'; end if;
      if s.statut <> 'EN_VALIDATION' then raise exception 'deja_traitee'; end if;
      m := case a->>'verdict' when 'juste' then 'Avis du professionnel : juste.' when 'corriger' then 'Avis du professionnel : à corriger.' when 'retirer' then 'Avis du professionnel : à retirer.' end;
      if m is null then raise exception 'verdict_inconnu'; end if;
      m := btrim(m || ' ' || left(coalesce(a->>'remarque', ''), 1500));
      insert into public.aura_skill_reviews (skill_id, version, relecteur, specialite, avis, motif, professionnel)
        values (s.id, s.version, p_auteur, pro.metier, case when a->>'verdict' = 'juste' then 'favorable' else 'defavorable' end, m, pro.id);
      if a->>'verdict' = 'juste' then
        perform public.aura_skill_changer_statut(s.id, 'VALIDEE', p_auteur::text, m); st := public.aura_skill_changer_statut(s.id, 'PUBLIEE', p_auteur::text, m);
      else st := public.aura_skill_changer_statut(s.id, 'REFUSEE', p_auteur::text, m); end if;
      ok := ok + 1; res := res || jsonb_build_object('id', a->>'id', 'statut', st);
    exception when others then res := res || jsonb_build_object('id', a->>'id', 'erreur', sqlerrm); end;
  end loop;
  if ok = 0 and p_pro is null then delete from public.aura_skill_professionnels where id = pro.id; end if;
  return jsonb_build_object('professionnel', case when ok > 0 or p_pro is not null then pro.id end, 'resultats', res);
end $$;

-- Retrait demandé par la personne : nom effacé, avis écartés, et les fiches qui ne tenaient que par elle repassent en validation.
create or replace function public.aura_revue_pro_retirer(p_pro uuid, p_auteur uuid) returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare c record; n int := 0; m text := 'Avis retiré à la demande du professionnel';
begin
  update public.aura_skill_professionnels set nom = null, retire_le = now() where id = p_pro and retire_le is null;
  if not found then raise exception 'personne_introuvable'; end if;
  for c in select k.id, k.version, k.risque from public.aura_skill_catalog k where k.statut = 'PUBLIEE' and exists (select 1 from public.aura_skill_reviews r where r.skill_id = k.id and r.version = k.version and r.professionnel = p_pro) order by k.id for update loop
    if not exists (select 1 from public.aura_skill_avis_actifs(c.id, c.version) d where d.avis = 'favorable' and (c.risque in ('faible', 'modere') or d.specialite is not null)) then
      perform public.aura_skill_changer_statut(c.id, 'SUSPENDUE', p_auteur::text, m); perform public.aura_skill_changer_statut(c.id, 'EN_VALIDATION', p_auteur::text, m); n := n + 1;
    end if;
  end loop;
  return n;
end $$;

-- Ce que voit la console : toutes les briques à risque élevé, leurs sources, les avis donnés et les personnes.
create or replace function public.aura_revue_pro_liste() returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'fiches', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nom', c.nom, 'famille', c.famille, 'version', c.version, 'statut', c.statut, 'contenu', v.contenu,
      'sources', (select coalesce(jsonb_agg(jsonb_build_object('organisme', x.organisme, 'titre', x.titre, 'url', x.url, 'extrait', x.extrait, 'confirme', x.confirme) order by x.id), '[]') from public.aura_skill_sources x where x.skill_id = c.id and x.version = c.version),
      'avis', (select coalesce(jsonb_agg(jsonb_build_object('nom', p.nom, 'metier', r.specialite, 'pays', p.pays, 'avis', r.avis, 'motif', r.motif, 'le', r.cree_le, 'retire', p.retire_le is not null) order by r.id desc), '[]')
        from public.aura_skill_reviews r left join public.aura_skill_professionnels p on p.id = r.professionnel where r.skill_id = c.id and r.version = c.version)) order by c.id), '[]')
      from public.aura_skill_catalog c join public.aura_skill_versions v on v.skill_id = c.id and v.version = c.version where c.risque not in ('faible', 'modere')),
    'personnes', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nom', p.nom, 'metier', p.metier, 'pays', p.pays, 'groupe', p.groupe, 'le', p.accord_le) order by p.accord_le desc), '[]') from public.aura_skill_professionnels p where p.retire_le is null))
$$;
do $$ declare f text; begin
  foreach f in array array['aura_skill_avis_actifs(text, integer)', 'aura_skill_changer_statut(text, text, text, text)', 'aura_skill_a_valider()', 'aura_revue_pro_enregistrer(uuid, uuid, text, text, text, text, jsonb)', 'aura_revue_pro_retirer(uuid, uuid)', 'aura_revue_pro_liste()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f); execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
