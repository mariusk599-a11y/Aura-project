-- « Effacer toutes mes données » efface vraiment tout ce que la personne a créé ; suppression du compte.
create or replace function public.aura_delete_my_data() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare moi uuid := auth.uid();
begin
  if moi is null then raise exception 'Connexion requise.'; end if;
  delete from public.conversations where user_id = moi;
  delete from public.projects where user_id = moi;
  delete from public.documents where user_id = moi;
  delete from public.files where user_id = moi;      -- les objets du stockage sont supprimés par le client avant l'appel
  delete from public.memories where user_id = moi;
  delete from public.reminders where user_id = moi;
  delete from public.feedback where user_id = moi;
  delete from public.daily_usage where user_id = moi;
  delete from public.procedures where user_id = moi;
  delete from public.prompts where user_id = moi;
  delete from public.learning_progress where user_id = moi;
  delete from public.job_applications where user_id = moi;
  delete from public.job_offers where user_id = moi;
  delete from public.job_alerts where user_id = moi;
  update public.safety_events set user_id = null, message_id = null where user_id = moi;
  update public.profiles set display_name = null, job_profile = null, email_digest = false where id = moi;
end $$;
revoke all on function public.aura_delete_my_data() from public, anon;
grant execute on function public.aura_delete_my_data() to authenticated;

-- Suppression du compte par la personne elle-même. Impossible pour un compte de la console ; un paiement garde le compte (preuve d'achat), vidé de ses données.
create or replace function public.aura_delete_my_account() returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare moi uuid := auth.uid();
begin
  if moi is null then raise exception 'Connexion requise.'; end if;
  if exists (select 1 from public.profiles where id = moi and role in ('admin', 'editor')) then raise exception 'Un compte de la console ne peut pas être supprimé ici.'; end if;
  perform public.aura_delete_my_data();
  if exists (select 1 from public.payments where user_id = moi) then return 'vide'; end if;
  delete from auth.users where id = moi;
  return 'supprime';
end $$;
revoke all on function public.aura_delete_my_account() from public, anon;
grant execute on function public.aura_delete_my_account() to authenticated;
