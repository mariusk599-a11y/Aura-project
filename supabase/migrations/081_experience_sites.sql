-- L'expérience de recherche d'Aura : par site, combien de pages lues, refusées et citées sur 60 jours.
-- Lecture seule du suivi des preuves ; aucune table modifiée, aucun mot de conversation, aucune personne.
create or replace function public.aura_experience_sites(p_hotes text[]) returns table (hote text, lues integer, refus integer, citees integer)
language sql stable security definer set search_path = '' as $$
  with p as (
    select regexp_replace(lower(substring(url from '^https?://([^/:?#]+)')), '^www\.', '') as h, lue, etat, raison
    from public.preuves where origine = 'web' and url is not null and cree_le > now() - interval '60 days'
  )
  select h, count(*) filter (where lue)::integer, count(*) filter (where not lue and raison like '%page non lisible%')::integer, count(*) filter (where lue and etat = 'utilisee')::integer
  from p where h = any (p_hotes[1:20]) group by h;
$$;
revoke all on function public.aura_experience_sites(text[]) from public, anon, authenticated;
grant execute on function public.aura_experience_sites(text[]) to service_role;
