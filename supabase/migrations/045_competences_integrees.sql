-- Le savoir des compétences voyage maintenant avec le programme (16 000 fiches composées à la demande).
-- La table ne garde que les fiches modifiées, désactivées ou ajoutées par l'administrateur ; les 6 000 copies d'origine sont retirées.
delete from public.competences where origine = 'aura';
alter table public.competences alter column origine set default 'admin';
drop function if exists public.aura_competences_importer(jsonb);
drop function if exists public.aura_competences_index();
-- Usage et avis par compétence (jamais le texte des conversations).
create or replace function public.aura_competences_stats(p_jours integer default 30) returns table (id text, n bigint, plus bigint, moins bigint, dernier timestamptz)
language sql stable security invoker set search_path = public as $$
  select m.competence, count(*), count(*) filter (where f.rating > 0), count(*) filter (where f.rating < 0), max(m.created_at)
  from public.messages m left join public.feedback f on f.message_id = m.id
  where m.competence is not null and m.created_at > now() - make_interval(days => least(greatest(p_jours, 1), 365))
  group by m.competence order by 2 desc limit 500
$$;
revoke all on function public.aura_competences_stats(integer) from public, anon, authenticated;
grant execute on function public.aura_competences_stats(integer) to service_role;
