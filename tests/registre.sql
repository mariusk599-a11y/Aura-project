create function pg_temp.refuse(q text, attendu text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm !~ attendu then raise exception 'mauvais refus pour « % » : %', q, sqlerrm; end if; return; end;
  raise exception 'aurait dû être refusé : %', q;
end $$;
grant execute on function pg_temp.refuse(text, text) to public;
set role service_role;
do $$ declare r jsonb; v jsonb := '[{"id":"domaine-metiers-macon","type":"domaine","famille":"metiers","nom":"Maçon","risque":"faible","contenu":{"a":1}},{"id":"domaine-quotidien-fievre","type":"domaine","famille":"quotidien","nom":"Fièvre","risque":"eleve","contenu":{"a":2}}]';
  u text := '00000000-0000-0000-0000-000000000001'; m text := 'domaine-metiers-macon'; f text := 'domaine-quotidien-fievre';
begin
  r := aura_skill_importer(v); assert r->>'nouvelles' = '2', r::text;
  r := aura_skill_importer(v); assert r = '{"nouvelles":0,"modifiees":0,"retirees_du_service":0}', 'relancer ne change rien';
  assert aura_skill_resume()->>'qualifiees' = '0', 'rien n''est qualifié au départ';
  perform pg_temp.refuse(format('select aura_skill_changer_statut(%L,''PUBLIEE'',''x'',''essai direct'')', m), 'passage_interdit');
  perform pg_temp.refuse(format('select aura_skill_changer_statut(%L,null,''x'',''essai nul'')', m), 'passage_interdit');
  perform pg_temp.refuse(format('select aura_skill_changer_statut(%L,''VALIDEE'',''x'','''')', m), 'motif');
  perform pg_temp.refuse(format('select aura_skill_changer_statut(%L,''VALIDEE'',''x'',''sans source'')', m), 'source_manquante');
  insert into aura_skill_sources(skill_id,version,titre,url,licence,verifie_le) values (m,1,'Guide','https://exemple.test/a','CC BY',current_date),(f,1,'Guide','https://exemple.test/b','CC BY',current_date);
  perform pg_temp.refuse(format('select aura_skill_changer_statut(%L,''VALIDEE'',''x'',''sans revue'')', m), 'revue_humaine');
  insert into aura_skill_reviews(skill_id,version,relecteur,avis,motif) values (m,1,u::uuid,'defavorable','Procédure incomplète'),(f,1,u::uuid,'favorable','Procédure correcte');
  perform pg_temp.refuse(format('select aura_skill_changer_statut(%L,''VALIDEE'',''x'',''avis négatif'')', m), 'avis_defavorable');
  perform pg_temp.refuse(format('select aura_skill_changer_statut(%L,''VALIDEE'',''x'',''non spécialiste'')', f), 'revue_humaine');
  insert into aura_skill_reviews(skill_id,version,relecteur,avis,motif) values (m,1,u::uuid,'favorable','Corrigé et relu');
  perform aura_skill_changer_statut(m,'VALIDEE',u,'preuves réunies'); perform aura_skill_changer_statut(m,'PUBLIEE',u,'publication');
  assert aura_skill_resume()->>'qualifiees' = '1', 'une compétence qualifiée';
  r := aura_skill_importer(jsonb_set(v,'{0,contenu,a}','9') - 1); assert r = '{"nouvelles":0,"modifiees":1,"retirees_du_service":1}', r::text;
  assert (select statut = 'EN_VALIDATION' and version = 2 from aura_skill_catalog where id = m), 'une modification repart en validation';
  assert (select count(*) = 2 from aura_skill_versions where skill_id = m), 'l''ancienne version est gardée';
  perform pg_temp.refuse(format('select aura_skill_changer_statut(%L,''VALIDEE'',''x'',''ancienne preuve'')', m), 'source_manquante');
  assert (select count(*) = 4 from aura_skill_audit_logs where skill_id = m), 'tout est au journal';
  perform pg_temp.refuse('update aura_skill_catalog set statut=''PUBLIEE''', 'permission denied');
  perform pg_temp.refuse('delete from aura_skill_audit_logs', 'permission denied');
end $$;
reset role;
select pg_temp.refuse('update aura_skill_versions set contenu=''{}''', 'historique'), pg_temp.refuse('delete from aura_skill_reviews', 'historique'), pg_temp.refuse('truncate aura_skill_audit_logs', 'historique');
set role anon; select pg_temp.refuse('select * from aura_skill_catalog', 'permission denied'), pg_temp.refuse('select aura_skill_resume()', 'permission denied');
set role authenticated; select pg_temp.refuse('select * from aura_skill_reviews', 'permission denied'), pg_temp.refuse('select aura_skill_importer(''[]'')', 'permission denied');
