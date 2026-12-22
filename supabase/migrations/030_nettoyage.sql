-- Nettoyage : réglages de l'ancienne voie de réponse retirés ; indicateur « autre modèle » rapporté au modèle principal actuel.
delete from public.app_settings where key in ('model', 'free_model');
create or replace view public.aura_quality_daily with (security_invoker = true) as
select (m.created_at at time zone 'UTC')::date as jour,
  count(*) as reponses,
  count(*) filter (where m.status = 'failed') as echecs,
  round(100.0 * count(*) filter (where m.used_web or m.used_local) / nullif(count(*), 0), 1) as pct_sourcees,
  round(100.0 * count(*) filter (where (m.used_web or m.used_local) and exists (select 1 from public.message_sources s where s.message_id = m.id and s.cited))
        / nullif(count(*) filter (where m.used_web or m.used_local), 0), 1) as pct_sourcees_avec_citation,
  round(100.0 * count(f.message_id) filter (where f.rating = 1) / nullif(count(f.message_id), 0), 1) as pct_satisfaction,
  count(f.message_id) as nb_avis,
  percentile_cont(0.5) within group (order by m.latency_ms) filter (where m.status = 'complete') as latence_mediane_ms,
  round(sum(m.cost_usd), 4) as cout_total_usd,
  round(avg(m.cost_usd) filter (where m.status = 'complete'), 5) as cout_moyen_usd,
  sum(m.credits_charged) as credits_factures,
  count(*) filter (where m.model is not null and m.model not like 'openai/gpt-oss-120b%') as reponses_autre_modele
from public.messages m
left join public.feedback f on f.message_id = m.id
where m.role = 'assistant'
group by 1;
