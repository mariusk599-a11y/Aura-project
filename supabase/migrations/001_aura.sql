-- AURA — modèle de données Supabase (Postgres + pgvector).
-- Principe : le navigateur ne fait que LIRE ses propres données. Toute écriture sensible (messages, crédits,
-- paiements) passe par les Edge Functions avec la clé de service, via des fonctions SQL atomiques.

create schema if not exists extensions;
create extension if not exists vector with schema extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists unaccent with schema extensions;

-- Configuration de recherche plein texte française sans accents (« démarche » = « demarche »).
do $$ begin
  create text search configuration public.fr_unaccent (copy = pg_catalog.french);
exception when unique_violation then null; end $$;
alter text search configuration public.fr_unaccent alter mapping for hword, hword_part, word with extensions.unaccent, french_stem;

-- ------------------------------------------------------------------ Utilisateurs
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name is null or length(display_name) <= 60),
  country_code text not null default 'CI',
  locale text not null default 'fr-CI',
  voice_enabled boolean not null default false,
  memory_enabled boolean not null default false,      -- mémoire : désactivée tant que l'utilisateur ne l'active pas
  proactive_enabled boolean not null default false,   -- suggestions de rappels : idem
  private_docs_enabled boolean not null default true, -- utiliser mes fichiers dans les réponses
  is_anonymous boolean not null default true,
  role text not null default 'user' check (role in ('user', 'editor', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.aura_handle_new_user() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.profiles (id, display_name, is_anonymous)
  values (new.id, nullif(left(btrim(coalesce(new.raw_user_meta_data->>'display_name', '')), 60), ''), coalesce(new.is_anonymous, false))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists aura_on_auth_user_created on auth.users;
create trigger aura_on_auth_user_created after insert on auth.users for each row execute function public.aura_handle_new_user();

-- ------------------------------------------------------------------ Espace de travail : projets
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  description text check (description is null or length(description) <= 500),
  instructions text check (instructions is null or length(instructions) <= 4000), -- consignes propres au projet
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists projects_user_idx on public.projects (user_id, updated_at desc);

-- ------------------------------------------------------------------ Conversations
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  title text not null default 'Nouvelle conversation' check (length(title) <= 120),
  mode text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists conversations_user_idx on public.conversations (user_id, updated_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (length(content) <= 60000),
  status text not null default 'complete' check (status in ('streaming', 'complete', 'failed')),
  mode text,                      -- raccourci « Travailleurs » utilisé (courrier, panne, budget…)
  intent text,                    -- décision du routeur (local, actualite, redaction…)
  used_web boolean not null default false,
  used_local boolean not null default false,
  model text,
  input_tokens integer, output_tokens integer, cache_read_tokens integer, cache_write_tokens integer,
  search_calls integer not null default 0,
  cost_usd numeric(10,6),         -- coût réel calculé à partir de l'usage renvoyé par les API
  credits_charged integer not null default 0,
  latency_ms integer,
  created_at timestamptz not null default now()
);
create index if not exists messages_conv_idx on public.messages (conversation_id, created_at);
create index if not exists messages_user_day_idx on public.messages (user_id, created_at desc);
create index if not exists messages_created_idx on public.messages (created_at desc);

-- ------------------------------------------------------------------ Base de connaissances locale vérifiée
create table if not exists public.knowledge_sources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  publisher text not null,                       -- ex. « Service Public de Côte d'Ivoire », « OHADA »
  canonical_url text check (canonical_url is null or canonical_url ~ '^https://'),
  category text not null check (category in ('demarche', 'travail', 'ohada', 'fiscalite', 'entreprise', 'education', 'sante', 'autre')),
  jurisdiction text not null default 'CI',
  published_at date,
  reviewed_at timestamptz,                       -- dernière vérification humaine
  reviewed_by uuid references auth.users(id) on delete set null,
  valid_until date,                              -- au-delà, la source est écartée jusqu'à nouvelle vérification
  trust_level smallint not null default 3 check (trust_level between 1 and 5),  -- 5 = texte officiel
  status text not null default 'draft' check (status in ('draft', 'published', 'retired')),
  license_note text,                             -- droit d'utilisation du contenu
  created_at timestamptz not null default now()
);

create table if not exists public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.knowledge_sources(id) on delete cascade,
  chunk_index integer not null,
  heading text,
  content text not null check (length(content) between 20 and 6000),
  embedding extensions.vector(1024),                        -- Voyage voyage-3.5-lite (multilingue, 1024 dimensions)
  fts tsvector generated always as (to_tsvector('public.fr_unaccent', coalesce(heading, '') || ' ' || content)) stored,
  token_count integer,
  unique (source_id, chunk_index)
);
create index if not exists knowledge_chunks_embedding_idx on public.knowledge_chunks using hnsw (embedding extensions.vector_cosine_ops);
create index if not exists knowledge_chunks_fts_idx on public.knowledge_chunks using gin (fts);

-- Recherche hybride : plein texte français + similarité vectorielle, fusion par rang (Reciprocal Rank Fusion).
-- Seules les sources publiées, non expirées et au niveau de confiance demandé sont renvoyées.
create or replace function public.aura_match_chunks(query_text text, query_embedding extensions.vector(1024), match_count integer default 6,
  min_trust smallint default 3, p_category text default null)
returns table (chunk_id uuid, source_id uuid, title text, publisher text, url text, heading text, content text,
               reviewed_at timestamptz, trust_level smallint, score double precision)
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  with eligible as (
    select c.id, c.source_id, c.heading, c.content, c.embedding, c.fts
    from public.knowledge_chunks c join public.knowledge_sources s on s.id = c.source_id
    where s.status = 'published' and s.trust_level >= min_trust
      and (s.valid_until is null or s.valid_until >= current_date)
      and (p_category is null or s.category = p_category)
  ),
  full_text as (
    select id, row_number() over (order by ts_rank_cd(fts, websearch_to_tsquery('public.fr_unaccent', query_text)) desc) as rk
    from eligible where fts @@ websearch_to_tsquery('public.fr_unaccent', query_text)
    limit 30
  ),
  semantic as (
    select id, row_number() over (order by embedding <=> query_embedding) as rk
    from eligible where query_embedding is not null and embedding is not null
    order by embedding <=> query_embedding limit 30
  ),
  fused as (
    select coalesce(f.id, v.id) as id, coalesce(1.0 / (50 + f.rk), 0) + coalesce(1.0 / (50 + v.rk), 0) as score
    from full_text f full outer join semantic v on v.id = f.id
  )
  select c.id, s.id, s.title, s.publisher, s.canonical_url, c.heading, c.content, s.reviewed_at, s.trust_level,
         fu.score * (0.8 + s.trust_level * 0.05) as score
  from fused fu join public.knowledge_chunks c on c.id = fu.id join public.knowledge_sources s on s.id = c.source_id
  order by score desc
  limit least(greatest(match_count, 1), 12);
$$;

-- ------------------------------------------------------------------ Sources citées par réponse
create table if not exists public.message_sources (
  message_id uuid not null references public.messages(id) on delete cascade,
  position smallint not null,                    -- numéro affiché [1], [2]…
  source_type text not null check (source_type in ('web', 'local', 'file')),
  file_id uuid,                                  -- fichier privé de l'utilisateur (source_type = 'file')
  knowledge_source_id uuid references public.knowledge_sources(id) on delete set null,
  url text, title text not null, publisher text, snippet text,
  cited boolean not null default false,          -- vrai si le texte de la réponse cite effectivement [position]
  consulted_at timestamptz not null default now(),
  primary key (message_id, position)
);

-- ------------------------------------------------------------------ Retours utilisateurs
create table if not exists public.feedback (
  message_id uuid primary key references public.messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating in (-1, 1)),
  reason text check (reason is null or reason in ('faux', 'source_absente', 'incomplet', 'trop_long', 'hors_sujet', 'utile')),
  comment text check (comment is null or length(comment) <= 1000),
  created_at timestamptz not null default now()
);


-- ------------------------------------------------------------------ Fichiers privés (base documentaire personnelle)
-- Le fichier est stocké dans le compartiment privé « aura-files » sous <user_id>/<file_id>/<nom>.
-- Son texte extrait est découpé et vectorisé par le serveur ; il n'est lisible que par son propriétaire.
create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  name text not null check (length(name) between 1 and 200),
  mime_type text not null,
  size_bytes integer not null check (size_bytes between 1 and 10485760),
  storage_path text not null unique,
  status text not null default 'uploaded' check (status in ('uploaded', 'processing', 'ready', 'failed')),
  error text,
  char_count integer,
  chunk_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists files_user_idx on public.files (user_id, created_at desc);

create table if not exists public.file_chunks (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references public.files(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  chunk_index integer not null,
  content text not null check (length(content) between 1 and 6000),
  embedding extensions.vector(1024),
  fts tsvector generated always as (to_tsvector('public.fr_unaccent', content)) stored,
  unique (file_id, chunk_index)
);
create index if not exists file_chunks_user_idx on public.file_chunks (user_id);
create index if not exists file_chunks_embedding_idx on public.file_chunks using hnsw (embedding extensions.vector_cosine_ops);
create index if not exists file_chunks_fts_idx on public.file_chunks using gin (fts);

-- Recherche hybride dans les fichiers D'UN SEUL utilisateur (le filtre p_user est obligatoire et non contournable).
create or replace function public.aura_match_my_chunks(p_user uuid, query_text text, query_embedding extensions.vector(1024),
  match_count integer default 5, p_project uuid default null)
returns table (chunk_id uuid, file_id uuid, file_name text, content text, score double precision)
language sql stable security definer set search_path = public, extensions, pg_temp as $$
  with eligible as (
    select c.id, c.file_id, c.content, c.embedding, c.fts
    from public.file_chunks c join public.files f on f.id = c.file_id
    where c.user_id = p_user and f.user_id = p_user and f.status = 'ready'
      and (p_project is null or f.project_id = p_project)
  ),
  full_text as (
    select id, row_number() over (order by ts_rank_cd(fts, websearch_to_tsquery('public.fr_unaccent', query_text)) desc) as rk
    from eligible where fts @@ websearch_to_tsquery('public.fr_unaccent', query_text) limit 30
  ),
  semantic as (
    select id, row_number() over (order by embedding <=> query_embedding) as rk
    from eligible where query_embedding is not null and embedding is not null
    order by embedding <=> query_embedding limit 30
  ),
  fused as (
    select coalesce(f.id, v.id) as id, coalesce(1.0 / (50 + f.rk), 0) + coalesce(1.0 / (50 + v.rk), 0) as score
    from full_text f full outer join semantic v on v.id = f.id
  )
  select c.id, fi.id, fi.name, c.content, fu.score
  from fused fu join public.file_chunks c on c.id = fu.id join public.files fi on fi.id = c.file_id
  order by fu.score desc limit least(greatest(match_count, 1), 10);
$$;

-- ------------------------------------------------------------------ Documents et code versionnés
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  conversation_id uuid references public.conversations(id) on delete set null,
  kind text not null check (kind in ('document', 'code')),
  language text check (language is null or language ~ '^[a-z0-9+#.-]{1,20}$'),  -- html, js, python, sql…
  title text not null check (length(btrim(title)) between 1 and 120),
  current_version integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists documents_user_idx on public.documents (user_id, updated_at desc);

create table if not exists public.document_versions (
  document_id uuid not null references public.documents(id) on delete cascade,
  version integer not null check (version >= 1),
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (length(content) <= 200000),
  author text not null check (author in ('user', 'assistant')),
  note text check (note is null or length(note) <= 200),
  created_at timestamptz not null default now(),
  primary key (document_id, version)
);

-- Une nouvelle version met à jour le numéro courant ; les versions ne sont jamais modifiées (historique fiable).
create or replace function public.aura_document_version_bump() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_owner uuid; v_cur integer;
begin
  select user_id, current_version into v_owner, v_cur from public.documents where id = new.document_id for update;
  if v_owner is null or v_owner <> new.user_id then raise exception 'document_introuvable'; end if;
  new.version := v_cur + 1;
  update public.documents set current_version = new.version, updated_at = now() where id = new.document_id;
  return new;
end $$;
drop trigger if exists aura_document_version_bump on public.document_versions;
create trigger aura_document_version_bump before insert on public.document_versions for each row execute function public.aura_document_version_bump();

-- ------------------------------------------------------------------ Mémoire et proactivité (avec consentement)
-- Une mémoire n'est enregistrée que si l'utilisateur la confirme ; elle est visible, modifiable et supprimable.
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (length(btrim(content)) between 3 and 300),
  origin text not null default 'user' check (origin in ('user', 'suggested')),
  created_at timestamptz not null default now()
);
create index if not exists memories_user_idx on public.memories (user_id, created_at desc);

-- Rappels : Aura peut seulement en PROPOSER ; seul l'utilisateur les crée ou les accepte.
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (length(btrim(title)) between 2 and 160),
  due_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'done', 'dismissed')),
  origin text not null default 'user' check (origin in ('user', 'suggested')),
  conversation_id uuid references public.conversations(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists reminders_user_due_idx on public.reminders (user_id, status, due_at);

-- Journal de sécurité (injections détectées dans une source, refus, abus) : lu par l'équipe uniquement.
create table if not exists public.safety_events (
  id bigserial primary key,
  user_id uuid,
  message_id uuid,
  kind text not null check (kind in ('injection_suspectee', 'refus_modele', 'limite_debit', 'contenu_bloque', 'erreur_fournisseur')),
  detail text check (detail is null or length(detail) <= 1000),
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------ Crédits, offres, paiements
create table if not exists public.plans (
  code text primary key,
  name text not null,
  kind text not null check (kind in ('pack', 'subscription')),
  price_xof integer not null check (price_xof > 0),
  credits integer not null check (credits > 0),
  period_days integer,                           -- abonnements : durée ; packs : validité des crédits
  active boolean not null default true,
  sort_order integer not null default 0
);
insert into public.plans (code, name, kind, price_xof, credits, period_days, sort_order) values
  ('pack_500', 'Pack Découverte', 'pack', 500, 12, 60, 1),
  ('pack_1500', 'Pack Régulier', 'pack', 1500, 40, 90, 2),
  ('pro_mois', 'Aura Pro (30 jours)', 'subscription', 3500, 100, 30, 3)
on conflict (code) do nothing;

-- Grand livre : le solde est TOUJOURS la somme des mouvements (jamais un compteur modifiable).
create table if not exists public.credit_ledger (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  delta integer not null check (delta <> 0),
  reason text not null check (reason in ('purchase', 'subscription', 'usage', 'refund', 'bonus', 'adjustment', 'expiry')),
  message_id uuid references public.messages(id) on delete set null,
  payment_id uuid,
  expires_at timestamptz,
  idempotency_key text unique,
  created_at timestamptz not null default now()
);
create index if not exists credit_ledger_user_idx on public.credit_ledger (user_id, created_at desc);

-- Quota gratuit : compteur par jour (heure d'Abidjan = UTC).
create table if not exists public.daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  free_used integer not null default 0,
  primary key (user_id, day)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  plan_code text not null references public.plans(code),
  amount_xof integer not null check (amount_xof > 0),
  provider text not null default 'cinetpay',
  channel text check (channel is null or channel in ('orange_money', 'mtn_money', 'wave', 'moov_money')),
  status text not null default 'initiated' check (status in ('initiated', 'pending', 'paid', 'failed', 'refunded')),
  provider_reference text unique,
  operator_reference text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_code text not null references public.plans(code),
  status text not null check (status in ('active', 'expired', 'cancelled')),
  current_period_start timestamptz not null,
  current_period_end timestamptz not null,
  payment_id uuid references public.payments(id),
  created_at timestamptz not null default now()
);

-- Cache des recherches web (mêmes questions fréquentes : « prix du passeport », « jours fériés 2027 »…).
create table if not exists public.search_cache (
  query_hash text primary key,
  provider text not null,
  results jsonb not null,
  created_at timestamptz not null default now()
);

-- Limitation de débit (anti-abus) : une ligne par requête acceptée.
create table if not exists public.rate_events (
  id bigserial primary key,
  user_id uuid not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_events_user_idx on public.rate_events (user_id, created_at desc);

-- ------------------------------------------------------------------ Fonctions de crédits (appelées par le serveur uniquement)
-- Solde : crédits payés non expirés + gratuit restant du jour.
create or replace function public.aura_balance(p_user uuid, p_free_per_day integer default 3)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'paid', greatest(0, coalesce((select sum(delta) from public.credit_ledger where user_id = p_user and (expires_at is null or expires_at > now())), 0)),
    'free_left', greatest(0, p_free_per_day - coalesce((select free_used from public.daily_usage where user_id = p_user and day = (now() at time zone 'UTC')::date), 0)),
    'free_per_day', p_free_per_day,
    'pro_until', (select max(current_period_end) from public.subscriptions where user_id = p_user and status = 'active' and current_period_end > now()));
$$;

-- Débit atomique après une réponse réussie : le quota gratuit d'abord, puis les crédits payés.
-- Idempotent (une même réponse n'est jamais facturée deux fois). Renvoie le nouveau solde.
create or replace function public.aura_charge(p_user uuid, p_credits integer, p_message uuid, p_free_per_day integer default 3)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_day date := (now() at time zone 'UTC')::date; v_free integer; v_paid integer; v_from_free integer; v_from_paid integer;
begin
  if p_credits <= 0 then return public.aura_balance(p_user, p_free_per_day); end if;
  perform pg_advisory_xact_lock(hashtext(p_user::text));
  if exists (select 1 from public.messages where id = p_message and credits_charged > 0) then return public.aura_balance(p_user, p_free_per_day); end if;
  insert into public.daily_usage (user_id, day) values (p_user, v_day) on conflict do nothing;
  select greatest(0, p_free_per_day - free_used) into v_free from public.daily_usage where user_id = p_user and day = v_day for update;
  v_from_free := least(v_free, p_credits);
  v_from_paid := p_credits - v_from_free;
  if v_from_paid > 0 then
    select greatest(0, coalesce(sum(delta), 0)) into v_paid from public.credit_ledger where user_id = p_user and (expires_at is null or expires_at > now());
    if v_paid < v_from_paid then raise exception 'credits_insuffisants' using errcode = 'P0001'; end if;
    insert into public.credit_ledger (user_id, delta, reason, message_id, idempotency_key) values (p_user, -v_from_paid, 'usage', p_message, 'usage:' || p_message);
  end if;
  update public.daily_usage set free_used = free_used + v_from_free where user_id = p_user and day = v_day;
  update public.messages set credits_charged = p_credits where id = p_message;
  return public.aura_balance(p_user, p_free_per_day) || jsonb_build_object('charged', p_credits, 'from_free', v_from_free, 'from_paid', v_from_paid);
end $$;

-- Paiement confirmé (webhook vérifié auprès du prestataire) : crédite une seule fois.
create or replace function public.aura_confirm_payment(p_reference text, p_amount integer, p_operator_ref text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare p public.payments%rowtype; pl public.plans%rowtype;
begin
  select * into p from public.payments where provider_reference = p_reference for update;
  if not found then raise exception 'paiement_introuvable'; end if;
  if p.status = 'paid' then return jsonb_build_object('already', true); end if;
  if p.amount_xof <> p_amount then raise exception 'montant_non_conforme'; end if;
  select * into pl from public.plans where code = p.plan_code;
  update public.payments set status = 'paid', paid_at = now(), operator_reference = left(p_operator_ref, 120) where id = p.id;
  insert into public.credit_ledger (user_id, delta, reason, payment_id, expires_at, idempotency_key)
  values (p.user_id, pl.credits, case when pl.kind = 'subscription' then 'subscription' else 'purchase' end, p.id,
          now() + make_interval(days => coalesce(pl.period_days, 365)), 'payment:' || p.id);
  if pl.kind = 'subscription' then
    insert into public.subscriptions (user_id, plan_code, status, current_period_start, current_period_end, payment_id)
    values (p.user_id, pl.code, 'active', now(), now() + make_interval(days => pl.period_days), p.id);
  end if;
  return jsonb_build_object('ok', true, 'credits', pl.credits);
end $$;

-- Dépense du jour (USD) pour le plafond du service gratuit (protection contre une consommation non bornée).
create or replace function public.aura_spent_today() returns numeric
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum(cost_usd), 0) from public.messages where created_at >= date_trunc('day', now() at time zone 'UTC') at time zone 'UTC';
$$;

-- Limitation de débit : au plus p_max requêtes par minute et par utilisateur.
create or replace function public.aura_rate_ok(p_user uuid, p_max integer default 8)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from public.rate_events where user_id = p_user and created_at > now() - interval '1 minute') >= p_max then return false; end if;
  insert into public.rate_events (user_id) values (p_user);
  return true;
end $$;

-- Suppression des données personnelles à la demande (droit à l'effacement).
create or replace function public.aura_delete_my_data() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise.'; end if;
  delete from public.conversations where user_id = auth.uid();
  delete from public.projects where user_id = auth.uid();
  delete from public.documents where user_id = auth.uid();
  delete from public.files where user_id = auth.uid();      -- les objets du stockage sont supprimés par le client avant l'appel
  delete from public.memories where user_id = auth.uid();
  delete from public.reminders where user_id = auth.uid();
  delete from public.feedback where user_id = auth.uid();
  delete from public.daily_usage where user_id = auth.uid();
end $$;

-- ------------------------------------------------------------------ Règles d'accès (RLS)
alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.message_sources enable row level security;
alter table public.knowledge_sources enable row level security;
alter table public.knowledge_chunks enable row level security;
alter table public.feedback enable row level security;
alter table public.plans enable row level security;
alter table public.credit_ledger enable row level security;
alter table public.daily_usage enable row level security;
alter table public.payments enable row level security;
alter table public.subscriptions enable row level security;
alter table public.search_cache enable row level security;
alter table public.rate_events enable row level security;
alter table public.projects enable row level security;
alter table public.files enable row level security;
alter table public.file_chunks enable row level security;
alter table public.documents enable row level security;
alter table public.document_versions enable row level security;
alter table public.memories enable row level security;
alter table public.reminders enable row level security;
alter table public.safety_events enable row level security;

create policy profiles_own on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_own_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()) and role = 'user');
create policy conversations_own on public.conversations for select to authenticated using (user_id = (select auth.uid()));
create policy conversations_own_delete on public.conversations for delete to authenticated using (user_id = (select auth.uid()));
create policy messages_own on public.messages for select to authenticated using (user_id = (select auth.uid()));
create policy message_sources_own on public.message_sources for select to authenticated
  using (exists (select 1 from public.messages m where m.id = message_id and m.user_id = (select auth.uid())));
create policy knowledge_sources_public on public.knowledge_sources for select to anon, authenticated using (status = 'published');
create policy feedback_own on public.feedback for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy plans_public on public.plans for select to anon, authenticated using (active);
create policy ledger_own on public.credit_ledger for select to authenticated using (user_id = (select auth.uid()));
create policy usage_own on public.daily_usage for select to authenticated using (user_id = (select auth.uid()));
create policy payments_own on public.payments for select to authenticated using (user_id = (select auth.uid()));
create policy subscriptions_own on public.subscriptions for select to authenticated using (user_id = (select auth.uid()));
-- Espace de travail : l'utilisateur gère librement SES projets, documents, mémoires et rappels.
create policy projects_own on public.projects for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy conversations_own_update on public.conversations for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid())
  and (project_id is null or exists (select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid()))));
create policy documents_own on public.documents for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid())
  and (project_id is null or exists (select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid()))));
create policy document_versions_read on public.document_versions for select to authenticated using (user_id = (select auth.uid()));
create policy document_versions_add on public.document_versions for insert to authenticated with check (user_id = (select auth.uid()));
create policy memories_own on public.memories for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy reminders_own on public.reminders for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Fichiers : lecture et suppression par le propriétaire ; la création passe par le serveur (contrôle du type et de la taille).
create policy files_own on public.files for select to authenticated using (user_id = (select auth.uid()));
create policy files_own_delete on public.files for delete to authenticated using (user_id = (select auth.uid()));
-- knowledge_chunks, file_chunks, search_cache, rate_events, safety_events : aucune politique = accès réservé au serveur (clé de service).

-- Les fonctions de crédits, de paiement et de recherche ne sont appelables que par le serveur.
revoke all on function public.aura_balance(uuid, integer), public.aura_charge(uuid, integer, uuid, integer), public.aura_confirm_payment(text, integer, text),
  public.aura_rate_ok(uuid, integer), public.aura_match_chunks(text, extensions.vector, integer, smallint, text), public.aura_match_my_chunks(uuid, text, extensions.vector, integer, uuid),
  public.aura_handle_new_user(), public.aura_document_version_bump(), public.aura_spent_today() from public, anon, authenticated;
grant execute on function public.aura_balance(uuid, integer), public.aura_charge(uuid, integer, uuid, integer), public.aura_confirm_payment(text, integer, text),
  public.aura_rate_ok(uuid, integer), public.aura_match_chunks(text, extensions.vector, integer, smallint, text), public.aura_match_my_chunks(uuid, text, extensions.vector, integer, uuid), public.aura_spent_today() to service_role;
revoke all on function public.aura_delete_my_data() from public, anon;
grant execute on function public.aura_delete_my_data() to authenticated;
