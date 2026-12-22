-- Aura Premium : abonnement mensuel, 2 000 FCFA par Mobile Money (CinetPay, 30 jours) ou 2,99 € par carte (Lemon Squeezy, renouvelé automatiquement).
-- Premium = limites quotidiennes plus hautes, et pas de blocage quand le quota gratuit du site est épuisé. Aura reste gratuite pour tous.
insert into public.plans (code, name, kind, price_xof, credits, period_days, sort_order, active)
values ('premium_mois', 'Aura Premium (30 jours)', 'subscription', 2000, 1, 30, 0, true)
on conflict (code) do update set name = excluded.name, price_xof = excluded.price_xof, period_days = excluded.period_days, active = true;
update public.plans set active = false where code <> 'premium_mois';

alter table public.subscriptions add column if not exists provider text not null default 'cinetpay';
alter table public.subscriptions add column if not exists provider_ref text;
create unique index if not exists subscriptions_provider_ref_idx on public.subscriptions (provider, provider_ref) where provider_ref is not null;
create index if not exists subscriptions_user_end_idx on public.subscriptions (user_id, current_period_end desc);

-- Est-ce que la personne est Premium en ce moment ? (Un abonnement résilié reste actif jusqu'à la fin de la période payée.)
create or replace function public.aura_premium_until(p_user uuid) returns timestamptz
language sql stable security definer set search_path = public, pg_temp as $$
  select max(current_period_end) from public.subscriptions
  where user_id = p_user and status in ('active', 'cancelled') and current_period_end > now();
$$;

-- Mobile Money : un renouvellement prolonge à partir de la fin de la période en cours (aucun jour perdu).
create or replace function public.aura_confirm_payment(p_reference text, p_amount integer, p_operator_ref text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare p public.payments%rowtype; pl public.plans%rowtype; v_start timestamptz;
begin
  select * into p from public.payments where provider_reference = p_reference for update;
  if not found then raise exception 'paiement_introuvable'; end if;
  if p.status = 'paid' then return jsonb_build_object('already', true); end if;
  if p.amount_xof <> p_amount then raise exception 'montant_non_conforme'; end if;
  select * into pl from public.plans where code = p.plan_code;
  update public.payments set status = 'paid', paid_at = now(), operator_reference = left(p_operator_ref, 120) where id = p.id;
  if pl.kind = 'subscription' then
    perform pg_advisory_xact_lock(hashtext(p.user_id::text));
    v_start := greatest(now(), coalesce(public.aura_premium_until(p.user_id), now()));
    insert into public.subscriptions (user_id, plan_code, status, current_period_start, current_period_end, payment_id, provider)
    values (p.user_id, pl.code, 'active', v_start, v_start + make_interval(days => pl.period_days), p.id, 'cinetpay');
  else
    insert into public.credit_ledger (user_id, delta, reason, payment_id, expires_at, idempotency_key)
    values (p.user_id, pl.credits, 'purchase', p.id, now() + make_interval(days => coalesce(pl.period_days, 365)), 'payment:' || p.id);
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- Carte bancaire (Lemon Squeezy) : état de l'abonnement reçu par notification signée, vérifiée par le serveur.
create or replace function public.aura_card_subscription(p_user uuid, p_ref text, p_status text, p_end timestamptz)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_status not in ('active', 'cancelled', 'expired') then raise exception 'statut_invalide'; end if;
  insert into public.subscriptions (user_id, plan_code, status, current_period_start, current_period_end, provider, provider_ref)
  values (p_user, 'premium_mois', p_status, now(), coalesce(p_end, now()), 'lemonsqueezy', p_ref)
  on conflict (provider, provider_ref) where provider_ref is not null
  do update set status = excluded.status, current_period_end = coalesce(p_end, subscriptions.current_period_end);
end $$;

revoke all on function public.aura_premium_until(uuid), public.aura_card_subscription(uuid, text, text, timestamptz) from public, anon, authenticated;
grant execute on function public.aura_premium_until(uuid), public.aura_card_subscription(uuid, text, text, timestamptz) to service_role;
revoke all on function public.aura_confirm_payment(text, integer, text) from public, anon, authenticated;
grant execute on function public.aura_confirm_payment(text, integer, text) to service_role;
