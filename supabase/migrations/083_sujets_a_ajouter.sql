-- Sujets à ajouter : ce qu'Aura ne sait pas encore faire, en quelques mots courants. Ni message, ni compte, ni conversation, ni heure précise.
-- Table nouvelle ; aucune table existante n'est modifiée. Effacé après 90 jours sans nouvelle demande, sauf ce que l'administrateur a gardé ou écarté.
create table if not exists public.aura_sujets (
  sujet text primary key check (length(sujet) between 3 and 80),
  demandes integer not null default 1 check (demandes > 0),
  premier date not null default current_date,
  dernier date not null default current_date,
  etat text not null default 'nouveau' check (etat in ('nouveau', 'garde', 'ecarte'))
);
alter table public.aura_sujets enable row level security;   -- aucune politique : réservé au serveur
revoke all on public.aura_sujets from public, anon, authenticated;
grant select, insert, update, delete on public.aura_sujets to service_role;

create or replace function public.aura_noter_sujet(p_sujet text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.aura_sujets where etat = 'nouveau' and dernier < current_date - 90;
  -- Au plus 500 sujets en attente : au-delà, seuls ceux déjà connus sont comptés.
  if (select count(*) from public.aura_sujets where etat = 'nouveau') >= 500 then
    update public.aura_sujets set demandes = demandes + 1, dernier = current_date where sujet = p_sujet;
  else
    insert into public.aura_sujets as s (sujet) values (p_sujet) on conflict (sujet) do update set demandes = s.demandes + 1, dernier = current_date;
  end if;
end $$;
revoke all on function public.aura_noter_sujet(text) from public, anon, authenticated;
grant execute on function public.aura_noter_sujet(text) to service_role;
