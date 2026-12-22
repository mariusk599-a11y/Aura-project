-- AURA — suivi quotidien des réponses pour la console (qualité, abstentions, temps de réponse, retours).
-- Aucune donnée personnelle : seulement des comptes et des durées. Lecture réservée au serveur (console admin).
create or replace view public.aura_reponses_daily with (security_invoker = true) as
select (m.created_at at time zone 'UTC')::date as jour,
  count(*) as reponses,
  count(*) filter (where m.intent like '%aucune_source') as abstentions,
  count(*) filter (where m.intent like 'modele:%') as generees_modele,
  count(*) filter (where m.intent like 'sans_ia:%' and m.intent not like '%aucune_source') as sourcees,
  count(*) filter (where m.intent like '%calcul') as calculs,
  count(*) filter (where m.intent ~ '(sante|detresse)') as sante,
  count(*) filter (where m.status <> 'complete') as echecs,
  round(percentile_cont(0.5) within group (order by m.latency_ms)::numeric) as latence_mediane_ms,
  round(percentile_cont(0.95) within group (order by m.latency_ms)::numeric) as latence_p95_ms,
  count(f.message_id) filter (where f.rating = 1) as avis_utiles,
  count(f.message_id) filter (where f.rating = -1) as avis_negatifs
from public.messages m
left join public.feedback f on f.message_id = m.id
where m.role = 'assistant'
group by 1;
revoke all on public.aura_reponses_daily from public, anon, authenticated;
grant select on public.aura_reponses_daily to service_role;
