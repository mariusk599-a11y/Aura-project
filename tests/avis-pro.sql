-- Avis d'un professionnel. Suite de validation.sql (les deux briques existent déjà).
create function pg_temp.refuse(q text, attendu text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    if sqlerrm !~ attendu then raise exception 'mauvais refus pour « % » : %', q, sqlerrm; end if; return; end;
  raise exception 'aurait dû être refusé : %', q;
end $$;
grant execute on function pg_temp.refuse(text, text) to public;
set role service_role;
do $$ declare u uuid := '00000000-0000-0000-0000-000000000001'; h text := 'domaine-quotidien-noyade'; r jsonb; pro uuid; pro2 uuid; v int;
  j text := '[{"id":"domaine-quotidien-noyade","version":%s,"verdict":"%s","remarque":"%s"}]';
begin
  select version into v from aura_skill_catalog where id = h;
  assert (select count(*) = 0 from jsonb_array_elements(aura_skill_a_valider()) x where x->>'id' = h), 'le risque élevé quitte la validation en groupe';
  assert (select x->'sources'->0->>'organisme' from jsonb_array_elements(aura_revue_pro_liste()->'fiches') x where x->>'id' = h) = 'École', 'le risque élevé a sa liste';
  r := aura_revue_pro_enregistrer(u, null, '09', 'Awa Test', 'Pompière', 'Pays test', format(j, v + 1, 'juste', '')::jsonb);
  assert r->'resultats'->0->>'erreur' = 'version_modifiee' and r->>'professionnel' is null and (select count(*) = 0 from aura_skill_professionnels), 'rien ne passe : la personne n''est pas gardée';
  r := aura_revue_pro_enregistrer(u, null, '09', 'Awa Test', 'Pompière', 'Pays test', '[{"id":"domaine-etudes-maths","version":2,"verdict":"juste"}]'); assert r->'resultats'->0->>'erreur' = 'competence_introuvable', 'risque faible : autre écran';
  r := aura_revue_pro_enregistrer(u, null, '09', 'Awa Test', 'Pompière', 'Pays test', format(j, v, 'juste', '')::jsonb); pro := (r->>'professionnel')::uuid;
  assert r->'resultats'->0->>'statut' = 'PUBLIEE', 'juste : validée';
  assert (select count(*) = 0 from aura_skill_reviews where motif ~ 'Awa') and (select count(*) = 0 from aura_skill_audit_logs where motif ~ 'Awa'), 'le nom ne va pas dans l''historique';
  r := aura_revue_pro_enregistrer(u, pro, '09', null, null, null, format(j, v, 'corriger', 'il manque un geste')::jsonb); assert r->'resultats'->0->>'erreur' = 'deja_traitee', 'déjà traitée';
  perform aura_skill_reouvrir(h, u);
  r := aura_revue_pro_enregistrer(u, pro, '09', null, null, null, format(j, v, 'corriger', 'il manque un geste')::jsonb); assert r->'resultats'->0->>'statut' = 'REFUSEE', 'à corriger : refusée';
  perform aura_skill_reouvrir(h, u);
  r := aura_revue_pro_enregistrer(u, null, '09', 'Bea Test', 'Secouriste', 'Pays test', format(j, v, 'juste', '')::jsonb); assert r->'resultats'->0->>'erreur' = 'avis_defavorable', 'l''avis négatif d''un autre bloque';
  r := aura_revue_pro_enregistrer(u, pro, '09', null, null, null, format(j, v, 'juste', '')::jsonb); assert r->'resultats'->0->>'statut' = 'PUBLIEE', 'la même personne change d''avis';
  perform aura_skill_reouvrir(h, u); r := aura_revue_pro_enregistrer(u, null, '09', 'Bea Test', 'Secouriste', 'Pays test', format(j, v, 'juste', '')::jsonb); pro2 := (r->>'professionnel')::uuid;
  assert aura_revue_pro_retirer(pro, u) = 0, 'il reste un autre avis favorable'; assert (select nom is null and retire_le is not null from aura_skill_professionnels where id = pro), 'nom effacé';
  perform pg_temp.refuse(format('select aura_revue_pro_retirer(%L,%L)', pro, u), 'personne_introuvable');
  assert aura_revue_pro_retirer(pro2, u) = 1, 'une fiche ne tenait que par elle'; assert (select statut = 'EN_VALIDATION' from aura_skill_catalog where id = h), 'plus aucun avis : à revoir';
  perform pg_temp.refuse(format('select aura_skill_avis(%L,%s,%L,''favorable'',''Fiche lue et source'')', h, v, u), 'revue_humaine');
  perform pg_temp.refuse(format('select aura_revue_pro_enregistrer(%L,%L,''09'',null,null,null,''[]'')', u, pro), 'personne_introuvable');
  assert aura_revue_pro_liste()::text !~ 'Awa|Bea', 'aucun nom retiré ne reste visible';
end $$;
set role anon; select pg_temp.refuse('select aura_revue_pro_liste()', 'permission denied'), pg_temp.refuse('select * from aura_skill_professionnels', 'permission denied');
set role authenticated; select pg_temp.refuse('select aura_revue_pro_retirer(null,null)', 'permission denied'), pg_temp.refuse('select * from aura_skill_professionnels', 'permission denied');
