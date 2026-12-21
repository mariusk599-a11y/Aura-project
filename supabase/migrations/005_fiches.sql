-- AURA — texte complet des fiches de la base locale (pour les modifier depuis la console d'administration).
alter table public.knowledge_sources add column if not exists body text check (body is null or length(body) <= 60000);
alter table public.knowledge_sources add column if not exists updated_at timestamptz not null default now();
