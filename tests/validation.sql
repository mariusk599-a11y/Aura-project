create function pg_temp.refuse(q text, attendu text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm !~ attendu then raise exception 'mauvais refus pour « % » : %', q, sqlerrm; end if; return; end;
  raise exception 'aurait dû être refusé : %', q;
end $$;
grant execute on function pg_temp.refuse(text, text) to public;
set role service_role;
do $$ declare u uuid := '00000000-0000-0000-0000-000000000001'; a text := 'domaine-etudes-maths'; h text := 'domaine-quotidien-noyade'; n int;
  b jsonb := '[{"id":"domaine-etudes-maths","type":"domaine","famille":"etudes","nom":"Maths","risque":"faible","contenu":{"regles":"x"}},{"id":"domaine-quotidien-noyade","type":"domaine","famille":"quotidien","nom":"Noyade","risque":"eleve","contenu":{"regles":"y"}}]';
  p jsonb := '[{"id":"domaine-etudes-maths","titre":"Guide","url":"https://exemple.test/m","licence":"CC BY","organisme":"École","extrait":"une phrase exacte","confirme":"la règle"},{"id":"domaine-quotidien-noyade","titre":"Guide","url":"https://exemple.test/n","licence":"CC BY","organisme":"École","extrait":"une phrase exacte","confirme":"la règle"},{"id":"domaine-inconnu-x","titre":"Guide","url":"https://exemple.test/z","licence":"CC BY","organisme":"École","extrait":"une phrase exacte","confirme":"la règle"}]';
begin
  perform aura_skill_importer(b);
  perform pg_temp.refuse(format('select aura_skill_avis(%L,1,%L,''favorable'',''Fiche lue et source'')', a, u), 'source_manquante');
  assert (select count(*) = 0 from aura_skill_reviews where skill_id = a), 'un avis refusé ne laisse aucune trace';
  n := aura_skill_ajouter_sources(p, current_date); assert n = 2, 'deux preuves rangées'; assert aura_skill_ajouter_sources(p, current_date) = 0, 'relancer ne change rien';
  perform pg_temp.refuse(format('select aura_skill_avis(%L,2,%L,''favorable'',''Fiche lue et source'')', a, u), 'version_modifiee');
  perform pg_temp.refuse(format('select aura_skill_avis(%L,1,%L,''favorable'',''Fiche lue et source'')', h, u), 'revue_humaine');
  assert aura_skill_avis(a, 1, u, 'favorable', 'Fiche lue et source') = 'PUBLIEE', 'validée';
  perform pg_temp.refuse(format('select aura_skill_avis(%L,1,%L,''favorable'',''Fiche lue et source'')', a, u), 'deja_traitee');
  assert aura_skill_reouvrir(a, u) = 'EN_VALIDATION', 'avis repris'; perform pg_temp.refuse(format('select aura_skill_reouvrir(%L,%L)', a, u), 'rien_a_reprendre');
  assert aura_skill_avis(a, 1, u, 'defavorable', 'La règle est incomplète') = 'REFUSEE', 'refusée'; assert aura_skill_reouvrir(a, u) = 'EN_VALIDATION', 'refus repris';
  assert (select count(*) = 2 from aura_skill_reviews where skill_id = a), 'les deux avis restent';
  assert (select count(*) from jsonb_array_elements(aura_skill_a_valider()) x where x->>'id' = a and x->'sources'->0->>'organisme' = 'École') = 1, 'la console voit la preuve';
  -- la brique change : l'ancienne preuve ne la couvre plus
  perform aura_skill_importer(jsonb_set(b, '{0,contenu,regles}', '"z"')); assert aura_skill_ajouter_sources(p, current_date) = 0, 'pas de preuve sur un texte modifié';
  assert (select count(*) = 0 from jsonb_array_elements(aura_skill_a_valider()) x where x->>'id' = a), 'une fiche modifiée quitte la liste';
end $$;
set role anon; select pg_temp.refuse('select aura_skill_a_valider()', 'permission denied'), pg_temp.refuse('select aura_skill_avis(''a'',1,null,''favorable'',''x'')', 'permission denied');
set role authenticated; select pg_temp.refuse('select aura_skill_reouvrir(''a'',null)', 'permission denied');
