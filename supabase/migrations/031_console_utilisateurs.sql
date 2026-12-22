-- Console : liste des utilisateurs avec Premium et double authentification ; Premium offert depuis la console.
drop function if exists public.aura_admin_users(text, integer);
create function public.aura_admin_users(p_query text default null, p_limit integer default 50)
returns table (id uuid, email text, is_anonymous boolean, role text, created_at timestamptz, last_sign_in_at timestamptz,
               premium_until timestamptz, premium_source text, mfa boolean, questions bigint)
language sql stable security definer set search_path = public, pg_temp as $$
  select u.id, u.email::text, coalesce(u.is_anonymous, false), p.role, u.created_at, u.last_sign_in_at,
    public.aura_premium_until(u.id),
    (select s.provider from public.subscriptions s where s.user_id = u.id and s.status in ('active', 'cancelled') and s.current_period_end > now() order by s.current_period_end desc limit 1),
    exists (select 1 from auth.mfa_factors f where f.user_id = u.id and f.status = 'verified'),
    (select count(*) from public.messages m where m.user_id = u.id and m.role = 'assistant')
  from auth.users u left join public.profiles p on p.id = u.id
  where (p_query is null or p_query = '' or u.email ilike '%' || p_query || '%' or u.id::text = p_query
         or (p_query = ':premium' and public.aura_premium_until(u.id) is not null)
         or (p_query = ':admin' and p.role in ('admin', 'editor')))
  order by u.created_at desc limit least(greatest(p_limit, 1), 200);
$$;
revoke all on function public.aura_admin_users(text, integer) from public, anon, authenticated;
grant execute on function public.aura_admin_users(text, integer) to service_role;

-- Premium offert (ou retiré) par l'administrateur. Ne touche jamais aux abonnements payés.
create or replace function public.aura_console_premium(p_user uuid, p_days integer)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_start timestamptz;
begin
  if p_days < 0 or p_days > 366 then raise exception 'duree_invalide'; end if;
  if p_days = 0 then
    update public.subscriptions set status = 'expired', current_period_end = now()
    where user_id = p_user and provider = 'console' and current_period_end > now();
    return;
  end if;
  v_start := greatest(now(), coalesce(public.aura_premium_until(p_user), now()));
  insert into public.subscriptions (user_id, plan_code, status, current_period_start, current_period_end, provider)
  values (p_user, 'premium_mois', 'active', v_start, v_start + make_interval(days => p_days), 'console');
end $$;
revoke all on function public.aura_console_premium(uuid, integer) from public, anon, authenticated;
grant execute on function public.aura_console_premium(uuid, integer) to service_role;
