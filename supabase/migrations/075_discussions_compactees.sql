-- Discussion compactée : un résumé du début, relu par Aura à la place des anciens messages. Aucun message n'est effacé ni modifié.
-- Le résumé vit et disparaît avec la conversation ; il n'est lu que par le serveur.
create table if not exists public.discussions_compactees (
  conversation_id uuid primary key references public.conversations(id) on delete cascade,
  texte text not null check (length(texte) between 1 and 3000),
  jusqu_a timestamptz not null,
  messages integer not null check (messages > 0),
  modifie timestamptz not null default now()
);
alter table public.discussions_compactees enable row level security;
revoke all on public.discussions_compactees from public, anon, authenticated;
grant select, insert, update, delete on public.discussions_compactees to service_role;

-- Le résumé, et le nombre de messages arrivés depuis.
create or replace function public.aura_resume_fil(p_conversation uuid) returns table (texte text, jusqu_a timestamptz, messages integer, apres integer)
language sql stable security definer set search_path = '' as $$
  select d.texte, d.jusqu_a, d.messages, (select count(*)::integer from public.messages m where m.conversation_id = d.conversation_id and m.status = 'complete' and m.created_at > d.jusqu_a)
  from public.discussions_compactees d where d.conversation_id = p_conversation;
$$;
revoke all on function public.aura_resume_fil(uuid) from public, anon, authenticated;
grant execute on function public.aura_resume_fil(uuid) to service_role;

-- Un ancien message modifié, retiré ou effacé : le résumé ne dit plus vrai, il est jeté et sera refait.
create or replace function public.aura_resume_perime() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.discussions_compactees d where d.conversation_id = old.conversation_id and d.jusqu_a >= old.created_at;
  return null;
end $$;
revoke all on function public.aura_resume_perime() from public, anon, authenticated;
drop trigger if exists messages_resume_modifie on public.messages;
create trigger messages_resume_modifie after update of content, status on public.messages for each row
  when (old.status = 'complete' and (old.content is distinct from new.content or old.status is distinct from new.status)) execute function public.aura_resume_perime();
drop trigger if exists messages_resume_efface on public.messages;
create trigger messages_resume_efface after delete on public.messages for each row when (old.status = 'complete') execute function public.aura_resume_perime();
