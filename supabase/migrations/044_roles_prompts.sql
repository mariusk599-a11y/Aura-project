-- Rôle gardé pendant toute la conversation, compétence utilisée par réponse (pour l'améliorer), et prompts réutilisables par personne.
alter table public.conversations add column if not exists role_aura text check (role_aura is null or length(role_aura) between 2 and 120);
alter table public.messages add column if not exists competence text check (competence is null or length(competence) <= 80);
create index if not exists messages_competence_idx on public.messages (competence, created_at desc) where competence is not null;
create table if not exists public.prompts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titre text not null check (length(btrim(titre)) between 2 and 80),
  contenu text not null check (length(btrim(contenu)) between 3 and 4000),
  type text not null default 'prompt' check (type in ('prompt','role')),
  modifie_le timestamptz not null default now()
);
create index if not exists prompts_user_idx on public.prompts (user_id, modifie_le desc);
alter table public.prompts enable row level security;
revoke all on public.prompts from anon;
grant select, insert, update, delete on public.prompts to authenticated;
drop policy if exists prompts_own on public.prompts;
create policy prompts_own on public.prompts for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- 200 prompts au plus par personne.
create or replace function public.prompts_limite() returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if (select count(*) from public.prompts where user_id = new.user_id) >= 200 then raise exception 'Limite de 200 prompts atteinte.'; end if;
  return new;
end $$;
drop trigger if exists prompts_limite on public.prompts;
create trigger prompts_limite before insert on public.prompts for each row execute function public.prompts_limite();
