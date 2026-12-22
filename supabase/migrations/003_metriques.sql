-- AURA — tableau de bord qualité (étape 5 : évaluer en continu précision, citations, sécurité, coûts, satisfaction).
-- Vues lisibles uniquement avec la clé de service (tableau SQL de Supabase ou outil interne), jamais par le navigateur.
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

create or replace view public.aura_safety_daily with (security_invoker = true) as
select (created_at at time zone 'UTC')::date as jour, kind as type, count(*) as nombre
from public.safety_events group by 1, 2;

-- Réponses jugées mauvaises, à relire chaque semaine pour améliorer la base locale et les consignes.
create or replace view public.aura_feedback_a_revoir with (security_invoker = true) as
select f.created_at, f.reason, f.comment, m.intent, m.model, m.used_web, m.used_local, left(q.content, 300) as question, left(m.content, 500) as reponse
from public.feedback f join public.messages m on m.id = f.message_id
left join lateral (select content from public.messages u where u.conversation_id = m.conversation_id and u.role = 'user' and u.created_at <= m.created_at order by u.created_at desc limit 1) q on true
where f.rating = -1 order by f.created_at desc;

revoke all on public.aura_quality_daily, public.aura_safety_daily, public.aura_feedback_a_revoir from public, anon, authenticated;
grant select on public.aura_quality_daily, public.aura_safety_daily, public.aura_feedback_a_revoir to service_role;
