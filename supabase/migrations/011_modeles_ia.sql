-- AURA — catalogue de modèles d'IA ouverts, téléchargés par l'administrateur sur SON serveur de modèles (Ollama),
-- puis proposés aux utilisateurs comme options (à la manière d'un choix entre modèles).
-- Les utilisateurs ne voient que le nom d'affichage et la description ; ils ne peuvent ni télécharger ni supprimer.
create table if not exists public.ai_models (
  id uuid primary key default gen_random_uuid(),
  tag text not null unique check (tag ~ '^[a-z0-9][a-z0-9._/-]{0,80}(:[a-z0-9._-]{1,40})?$'),  -- nom technique (ex. qwen2.5:7b)
  label text not null check (char_length(label) between 2 and 60),                                 -- nom affiché (ex. « Aura Pro »)
  description text not null default '' check (char_length(description) <= 200),
  enabled boolean not null default false,
  sort_order smallint not null default 10,
  status text not null default 'telechargement' check (status in ('telechargement', 'pret', 'erreur')),
  progress real not null default 0 check (progress between 0 and 1),
  size_bytes bigint,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.ai_models enable row level security;   -- aucune politique : seul le serveur (service_role) y accède

-- Liste publique : uniquement les modèles prêts et activés, sans le nom technique.
create or replace function public.aura_models_public()
returns table (id uuid, label text, description text)
language sql stable security definer set search_path = public, pg_temp as $$
  select m.id, m.label, m.description from public.ai_models m
  where m.enabled and m.status = 'pret' order by m.sort_order, m.label;
$$;
revoke all on function public.aura_models_public() from public;
grant execute on function public.aura_models_public() to anon, authenticated;
