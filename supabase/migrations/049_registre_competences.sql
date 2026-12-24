-- Registre central des compétences (Aura 500K, phase 1). Ajoute seulement : aucune table ni fiche existante n'est touchée.
-- On y suit les « briques » réellement écrites (domaines et méthodes), pas leurs combinaisons.
create table if not exists public.aura_skill_catalog (
  id text primary key check (id ~ '^(domaine|methode)-[a-z0-9]+-[a-z0-9-]+$' and length(id) <= 100),
  type text not null check (type in ('domaine', 'methode')),
  famille text not null check (famille in ('metiers', 'etudes', 'administration', 'creation', 'quotidien')),
  nom text not null check (length(nom) between 2 and 200),
  statut text not null default 'BROUILLON' check (statut in ('BROUILLON', 'EN_VALIDATION', 'REFUSEE', 'VALIDEE', 'PUBLIEE', 'SUSPENDUE', 'OBSOLETE', 'ARCHIVEE')),
  risque text not null check (risque in ('faible', 'modere', 'eleve', 'critique')),
  version integer not null default 1 check (version >= 1),
  controle_auto boolean not null default false,   -- forme, unicité et déclenchement vérifiés par les tests ; ce n'est PAS une validation
  en_service boolean not null default false,      -- utilisée aujourd'hui par Aura, même sans être qualifiée
  origine text not null default 'aura',
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);
create index if not exists aura_skill_catalog_filtre on public.aura_skill_catalog (statut, risque, famille);

create table if not exists public.aura_skill_versions (
  skill_id text not null references public.aura_skill_catalog(id),
  version integer not null check (version >= 1),
  contenu jsonb not null,
  empreinte text not null check (empreinte ~ '^[0-9a-f]{64}$'),
  auteur text not null default 'aura',
  cree_le timestamptz not null default now(),
  primary key (skill_id, version)
);
create table if not exists public.aura_skill_sources (
  id bigint generated always as identity primary key,
  skill_id text not null, version integer not null,
  titre text not null check (length(titre) between 3 and 300),
  url text not null check (url ~ '^https://'),
  licence text not null check (length(licence) between 2 and 100),
  verifie_le date not null,
  foreign key (skill_id, version) references public.aura_skill_versions(skill_id, version),
  unique (skill_id, version, url)
);
-- Avis d'une personne sur une version précise. Une IA ne signe jamais ici.
create table if not exists public.aura_skill_reviews (
  id bigint generated always as identity primary key,
  skill_id text not null, version integer not null,
  relecteur uuid not null references public.profiles(id),
  specialite text check (length(specialite) between 3 and 120),   -- métier de la personne ; exigé si le risque est élevé ou critique
  avis text not null check (avis in ('favorable', 'defavorable')),
  motif text not null check (length(motif) between 10 and 2000),
  cree_le timestamptz not null default now(),
  foreign key (skill_id, version) references public.aura_skill_versions(skill_id, version)
);
create index if not exists aura_skill_reviews_version on public.aura_skill_reviews (skill_id, version);
create index if not exists aura_skill_reviews_relecteur on public.aura_skill_reviews (relecteur);
create table if not exists public.aura_skill_audit_logs (
  id bigint generated always as identity primary key,
  skill_id text not null references public.aura_skill_catalog(id),
  version integer not null, de text, vers text not null,
  auteur text not null, motif text not null,
  cree_le timestamptz not null default now()
);
create index if not exists aura_skill_audit_skill on public.aura_skill_audit_logs (skill_id, id desc);

-- Le passé ne se réécrit pas : versions, avis et journal ne peuvent être ni modifiés ni supprimés.
create or replace function public.aura_skill_immuable() returns trigger language plpgsql set search_path = pg_catalog as $$
begin raise exception 'historique_non_modifiable'; end $$;
do $$ declare t text; begin
  foreach t in array array['aura_skill_versions', 'aura_skill_reviews', 'aura_skill_audit_logs'] loop
    execute format('drop trigger if exists immuable on public.%I', t);
    execute format('create trigger immuable before update or delete on public.%I for each row execute function public.aura_skill_immuable()', t);
    execute format('drop trigger if exists immuable_vider on public.%I', t);
    execute format('create trigger immuable_vider before truncate on public.%I for each statement execute function public.aura_skill_immuable()', t);
  end loop;
end $$;

-- Changement d'état : seuls les passages prévus sont acceptés, et la validation exige des preuves sur la version en cours.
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
    -- Le dernier avis de chaque personne compte.
    if exists (select 1 from (select distinct on (relecteur) avis from public.aura_skill_reviews x where x.skill_id = s.id and x.version = s.version order by relecteur, x.id desc) d where avis = 'defavorable') then raise exception 'avis_defavorable'; end if;
    if not exists (select 1 from public.aura_skill_reviews x where x.skill_id = s.id and x.version = s.version and x.avis = 'favorable' and (s.risque in ('faible', 'modere') or x.specialite is not null)) then raise exception 'revue_humaine_manquante'; end if;
  end if;
  update public.aura_skill_catalog set statut = p_vers, modifie_le = now() where id = s.id;
  insert into public.aura_skill_audit_logs (skill_id, version, de, vers, auteur, motif) values (s.id, s.version, s.statut, p_vers, p_auteur, left(btrim(p_motif), 1000));
  return p_vers;
end $$;

-- Inscrit les briques du programme. Un contenu changé crée une version et renvoie la brique en validation ; rien n'est supprimé.
create or replace function public.aura_skill_importer(p jsonb) returns jsonb language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare b jsonb; s public.aura_skill_catalog%rowtype; h text; n_new int := 0; n_maj int := 0; n_retrait int;
begin
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) = 0 then raise exception 'liste_vide'; end if;
  perform pg_advisory_xact_lock(424249);
  for b in select * from jsonb_array_elements(p) loop
    h := encode(digest((b->'contenu')::text, 'sha256'), 'hex');
    select * into s from public.aura_skill_catalog where id = b->>'id' for update;
    if not found then
      insert into public.aura_skill_catalog (id, type, famille, nom, statut, risque, controle_auto, en_service)
        values (b->>'id', b->>'type', b->>'famille', b->>'nom', 'EN_VALIDATION', b->>'risque', true, true);
      insert into public.aura_skill_versions (skill_id, version, contenu, empreinte) values (b->>'id', 1, b->'contenu', h);
      insert into public.aura_skill_audit_logs (skill_id, version, vers, auteur, motif) values (b->>'id', 1, 'EN_VALIDATION', 'aura', 'Inscription au registre : contrôle automatique seulement');
      n_new := n_new + 1;
    elsif (select empreinte from public.aura_skill_versions where skill_id = s.id and version = s.version) <> h then
      insert into public.aura_skill_versions (skill_id, version, contenu, empreinte) values (s.id, s.version + 1, b->'contenu', h);
      update public.aura_skill_catalog set version = s.version + 1, nom = b->>'nom', statut = 'EN_VALIDATION', en_service = true, controle_auto = true, modifie_le = now() where id = s.id;
      insert into public.aura_skill_audit_logs (skill_id, version, de, vers, auteur, motif) values (s.id, s.version + 1, s.statut, 'EN_VALIDATION', 'aura', 'Contenu modifié : nouvelle version à valider');
      n_maj := n_maj + 1;
    elsif not s.en_service then
      update public.aura_skill_catalog set en_service = true, modifie_le = now() where id = s.id;
    end if;
  end loop;
  update public.aura_skill_catalog c set en_service = false, modifie_le = now() where en_service and not exists (select 1 from jsonb_array_elements(p) x where x->>'id' = c.id);
  get diagnostics n_retrait = row_count;
  return jsonb_build_object('nouvelles', n_new, 'modifiees', n_maj, 'retirees_du_service', n_retrait);
end $$;

-- Chiffres de la console. « Qualifiée » = publiée, donc passée par toutes les preuves.
create or replace function public.aura_skill_resume() returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('briques', count(*), 'domaines', count(*) filter (where type = 'domaine'), 'methodes', count(*) filter (where type = 'methode'),
    'en_service', count(*) filter (where en_service), 'qualifiees', count(*) filter (where statut = 'PUBLIEE'), 'en_validation', count(*) filter (where statut = 'EN_VALIDATION'),
    'risque_eleve', count(*) filter (where risque in ('eleve', 'critique')), 'avec_source', count(*) filter (where exists (select 1 from public.aura_skill_sources s where s.skill_id = c.id and s.version = c.version)))
  from public.aura_skill_catalog c
$$;

-- Aucun accès depuis le navigateur. Le serveur lit, ajoute sources et avis ; états et versions passent par les fonctions ci-dessus.
do $$ declare t text; begin
  foreach t in array array['aura_skill_catalog', 'aura_skill_versions', 'aura_skill_sources', 'aura_skill_reviews', 'aura_skill_audit_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
    execute format('grant select on public.%I to service_role', t);
  end loop;
end $$;
grant insert on public.aura_skill_sources, public.aura_skill_reviews to service_role;
revoke all on function public.aura_skill_immuable(), public.aura_skill_changer_statut(text, text, text, text), public.aura_skill_importer(jsonb), public.aura_skill_resume() from public, anon, authenticated;
grant execute on function public.aura_skill_changer_statut(text, text, text, text), public.aura_skill_importer(jsonb), public.aura_skill_resume() to service_role;
