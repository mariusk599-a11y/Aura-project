-- Suivi des réponses : où une réponse a été donnée, ce qui n'allait pas, et la correction qu'Aura réutilise dans les autres conversations.
-- Confidentialité : le texte d'une conversation n'est montré que si elle appartient à l'administrateur qui regarde ; pour les autres
-- comptes, seulement l'échange que la personne a noté elle-même. Le reste n'apparaît que sous forme de comptes.
create table if not exists public.aura_corrections (
  id uuid primary key default gen_random_uuid(),
  question text not null check (length(question) between 3 and 300),
  formulations text not null default '' check (length(formulations) <= 1500),   -- autres façons de demander, une par ligne
  consigne text not null check (length(consigne) between 10 and 1500),
  actif boolean not null default true,
  usages integer not null default 0, dernier_usage timestamptz,
  message_id uuid references public.messages(id) on delete set null,
  cree_par uuid references auth.users(id) on delete set null,
  cree_le timestamptz not null default now(), modifie_le timestamptz not null default now()
);
create table if not exists public.aura_revues (
  message_id uuid primary key references public.messages(id) on delete cascade,
  statut text not null check (statut in ('corrigee', 'ignoree')),
  correction_id uuid references public.aura_corrections(id) on delete set null,
  le timestamptz not null default now()
);
create index if not exists aura_corrections_message_idx on public.aura_corrections (message_id);
create index if not exists aura_revues_correction_idx on public.aura_revues (correction_id);
alter table public.aura_corrections enable row level security;   -- aucune politique : réservé au serveur
alter table public.aura_revues enable row level security;
revoke all on public.aura_corrections, public.aura_revues from public, anon, authenticated;
grant all on public.aura_corrections, public.aura_revues to service_role;

create or replace function public.aura_correction_utilisee(p_id uuid) returns void language sql set search_path = public as $$
  update public.aura_corrections set usages = usages + 1, dernier_usage = now() where id = p_id
$$;

create or replace function public.aura_suivi(p_admin uuid, p_jours integer default 30) returns json language sql stable set search_path = public as $$
  with fil as (
    select m.*, lag(m.content) over w as question, lead(m.content) over w as suite, lead(m.role) over w as suite_role,
      count(*) filter (where m.role = 'assistant') over w as position, count(*) filter (where m.role = 'assistant') over (partition by m.conversation_id) as total
    from public.messages m where m.conversation_id in (select id from public.conversations where updated_at > now() - make_interval(days => least(greatest(p_jours, 1), 90)))
    window w as (partition by m.conversation_id order by m.created_at, m.role desc)
  ), vus as (
    select fil.*, f.rating, f.reason, f.comment, r.statut, r.correction_id, fil.user_id = p_admin as a_moi,
      case when f.rating = -1 then 'avis_negatif' when fil.status <> 'complete' then 'echec' when fil.intent like 'sans_ia:%aucune_source' then 'abstention'
        when fil.suite_role = 'user' and fil.suite ~* '^\W*(non\M(?! merci)|faux\M|c.est faux|c.est pas (ça|ca|vrai|bon)|ce n.est pas (ça|ca|vrai|bon|ce que)|tu (te trompes|n.as pas compris|as mal compris)|mauvaise réponse|je n.ai pas demand)' then 'contestee'
        when fil.latency_ms > 20000 then 'lente' when f.rating = 1 then 'avis_positif' end as signal
    from fil left join public.feedback f on f.message_id = fil.id left join public.aura_revues r on r.message_id = fil.id
    where fil.role = 'assistant' and fil.created_at > now() - make_interval(days => least(greatest(p_jours, 1), 90))
  )
  select json_build_object(
    'signaux', (select coalesce(json_object_agg(signal, n), '{}') from (select signal, count(*) n from vus where signal is not null group by 1) s),
    'total', (select count(*) from vus), 'a_moi', (select count(*) from vus where a_moi),
    'liste', (select coalesce(json_agg(l order by l.created_at desc), '[]') from (
      select v.id, v.created_at, v.signal, v.reason, v.comment, v.position, v.total, v.a_moi, v.statut, v.correction_id,
        case when v.a_moi then c.title end as titre, left(v.question, 300) as question, left(v.content, 400) as reponse
      from vus v join public.conversations c on c.id = v.conversation_id
      where v.signal is not null and (v.a_moi or v.rating is not null) order by v.created_at desc limit 200) l))
$$;

create or replace function public.aura_suivi_detail(p_admin uuid, p_message uuid) returns json language sql stable set search_path = public as $$
  with cible as (
    select m.*, m.user_id = p_admin as a_moi from public.messages m
    where m.id = p_message and m.role = 'assistant' and (m.user_id = p_admin or exists (select 1 from public.feedback f where f.message_id = m.id))
  ), fil as (
    select m.id, m.role, m.content, m.created_at, row_number() over (order by m.created_at, m.role desc) as rang
    from public.messages m join cible c on c.conversation_id = m.conversation_id
  ), place as (select rang from fil where id = p_message)
  select json_build_object('a_moi', c.a_moi, 'titre', case when c.a_moi then (select title from public.conversations where id = c.conversation_id) end,
    'competence', c.competence, 'intent', c.intent, 'modele', c.model, 'latence_ms', c.latency_ms, 'le', c.created_at,
    'position', (select count(*) from public.messages x where x.conversation_id = c.conversation_id and x.role = 'assistant' and x.created_at <= c.created_at),
    'total', (select count(*) from public.messages x where x.conversation_id = c.conversation_id and x.role = 'assistant'),
    'sources', (select coalesce(json_agg(json_build_object('titre', s.title, 'editeur', s.publisher, 'url', s.url) order by s.position), '[]') from public.message_sources s where s.message_id = c.id and s.cited and s.source_type <> 'file'),
    'messages', (select json_agg(json_build_object('role', f.role, 'texte', left(f.content, 6000), 'le', f.created_at, 'cible', f.id = p_message) order by f.rang)
      from fil f, place p where f.rang between p.rang - (case when c.a_moi then 6 else 1 end) and p.rang + (case when c.a_moi then 4 else 0 end)))
  from cible c
$$;
revoke all on function public.aura_correction_utilisee(uuid), public.aura_suivi(uuid, integer), public.aura_suivi_detail(uuid, uuid) from public, anon, authenticated;
grant execute on function public.aura_correction_utilisee(uuid), public.aura_suivi(uuid, integer), public.aura_suivi_detail(uuid, uuid) to service_role;

-- Chiffres justes : une réponse rédigée par l'IA sans source externe n'est pas une abstention ; « sourcée » veut dire qu'une source est citée.
create or replace view public.aura_reponses_daily with (security_invoker = true) as
select (m.created_at at time zone 'UTC')::date as jour,
  count(*) as reponses,
  count(*) filter (where m.intent like 'sans_ia:%aucune_source') as abstentions,
  count(*) filter (where m.model like 'Aura (%') as generees_modele,
  count(*) filter (where exists (select 1 from public.message_sources s where s.message_id = m.id and s.cited)) as sourcees,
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
