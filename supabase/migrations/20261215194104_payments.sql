-- Payments through Stripe: prices set in Teach, memberships, and purchases.
-- Stripe talks to the server; the server records what Stripe confirmed through functions that need its secret.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.app_secrets (name text primary key, value text not null);

-- The profile guard lets a confirmed payment change someone's level.
create or replace function public.guard_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and coalesce(current_setting('app.payment_sync', true), '') <> 'on' then
    if new.role is distinct from old.role and not public.is_admin() then
      raise exception 'only admins can change roles' using errcode = '42501';
    end if;
    if new.disabled_at is distinct from old.disabled_at and not public.is_admin() then
      raise exception 'only admins can turn accounts on or off' using errcode = '42501';
    end if;
    if not public.is_staff() then
      if new.level is distinct from old.level
        or new.program is distinct from old.program
        or new.cohort_id is distinct from old.cohort_id
        or new.modules_paused is distinct from old.modules_paused
        or new.email is distinct from old.email
        or new.id is distinct from old.id then
        raise exception 'only staff can change level, role, program, cohort or modules_paused'
          using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- One row of prices, in cents. A null price means "not offered yet".
create table public.payment_settings (
  id boolean primary key default true check (id),
  membership_monthly_cents int not null default 2500 check (membership_monthly_cents > 0),
  membership_yearly_cents int check (membership_yearly_cents > 0),
  class_cents int not null default 1200 check (class_cents >= 0),
  workshop_cents int not null default 3500 check (workshop_cents >= 0),
  ytt200_full_cents int check (ytt200_full_cents > 0),
  ytt200_deposit_cents int check (ytt200_deposit_cents > 0),
  ytt200_plan_months int check (ytt200_plan_months between 2 and 24),
  ytt300_full_cents int check (ytt300_full_cents > 0),
  ytt300_deposit_cents int check (ytt300_deposit_cents > 0),
  ytt300_plan_months int check (ytt300_plan_months between 2 and 24),
  stripe_webhook_id text,
  stripe_portal_config text,
  updated_at timestamptz not null default now()
);
insert into public.payment_settings default values;
alter table public.payment_settings enable row level security;
create policy "payment settings: signed-in read" on public.payment_settings for select to authenticated using (true);
create policy "payment settings: admins change" on public.payment_settings
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "active accounts only" on public.payment_settings as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

create table public.memberships (
  user_id uuid primary key references public.profiles on delete cascade,
  stripe_customer_id text,
  stripe_subscription_id text,
  status text,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.memberships enable row level security;
create policy "memberships: own or staff read" on public.memberships
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "active accounts only" on public.memberships as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles on delete set null,
  kind text not null check (kind in ('membership', 'class', 'workshop', 'library', 'ytt_full', 'ytt_deposit', 'ytt_plan', 'ytt_balance')),
  item_id uuid,
  attendance text check (attendance in ('in_person', 'live_stream')),
  amount_cents int not null check (amount_cents >= 0),
  list_cents int check (list_cents >= 0),
  stripe_session_id text unique,
  created_at timestamptz not null default now()
);
create index purchases_user_idx on public.purchases (user_id, kind, item_id);
alter table public.purchases enable row level security;
create policy "purchases: own or staff read" on public.purchases
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "active accounts only" on public.purchases as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

create or replace function private.check_sync_secret(p_secret text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if p_secret is null or not exists (select 1 from private.app_secrets where name = 'stripe_sync' and value = p_secret) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
end;
$$;

-- The server records a membership as Stripe reports it. Free accounts become members while it's live,
-- and go back to free when it ends; trainees, graduates and staff keep their level.
create or replace function public.stripe_sync_membership(
  p_secret text, p_user uuid, p_customer text, p_subscription text, p_status text, p_period_end timestamptz
) returns void language plpgsql security definer set search_path = ''
as $$
declare live boolean := p_status in ('active', 'trialing', 'past_due');
begin
  perform private.check_sync_secret(p_secret);
  -- Let the profile guard know this level change comes from a confirmed payment.
  perform set_config('app.payment_sync', 'on', true);
  insert into public.memberships (user_id, stripe_customer_id, stripe_subscription_id, status, current_period_end, updated_at)
    values (p_user, p_customer, p_subscription, p_status, p_period_end, now())
  on conflict (user_id) do update set
    stripe_customer_id = coalesce(excluded.stripe_customer_id, public.memberships.stripe_customer_id),
    stripe_subscription_id = coalesce(excluded.stripe_subscription_id, public.memberships.stripe_subscription_id),
    status = excluded.status, current_period_end = excluded.current_period_end, updated_at = now();
  if live then
    update public.profiles set level = 'member' where id = p_user and level = 'free';
  elsif p_status is not null then
    update public.profiles set level = 'free' where id = p_user and level = 'member';
  end if;
end;
$$;

-- Remember someone's Stripe customer before they've bought anything.
create or replace function public.stripe_sync_customer(p_secret text, p_user uuid, p_customer text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform private.check_sync_secret(p_secret);
  insert into public.memberships (user_id, stripe_customer_id) values (p_user, p_customer)
  on conflict (user_id) do update set stripe_customer_id = excluded.stripe_customer_id, updated_at = now();
end;
$$;

-- Record a paid checkout once, however many times Stripe reports it.
create or replace function public.stripe_sync_purchase(
  p_secret text, p_session text, p_user uuid, p_kind text, p_item uuid, p_attendance text, p_amount int, p_list int
) returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform private.check_sync_secret(p_secret);
  insert into public.purchases (stripe_session_id, user_id, kind, item_id, attendance, amount_cents, list_cents)
    values (p_session, p_user, p_kind, p_item, p_attendance, p_amount, p_list)
  on conflict (stripe_session_id) do nothing;
end;
$$;

-- Everything raised funds the scholarship.
create or replace function public.payment_totals()
returns table (scholarship_cents bigint, extra_cents bigint, purchase_count bigint)
language sql stable security definer set search_path = ''
as $$
  select coalesce(sum(amount_cents), 0), coalesce(sum(greatest(amount_cents - coalesce(list_cents, amount_cents), 0)), 0), count(*)
  from public.purchases
  where public.is_admin();
$$;

revoke execute on function private.check_sync_secret(text) from public, anon, authenticated;
revoke execute on function public.stripe_sync_membership(text, uuid, text, text, text, timestamptz) from public;
revoke execute on function public.stripe_sync_customer(text, uuid, text) from public;
revoke execute on function public.stripe_sync_purchase(text, text, uuid, text, uuid, text, int, int) from public;
grant execute on function public.stripe_sync_membership(text, uuid, text, text, text, timestamptz) to anon, authenticated;
grant execute on function public.stripe_sync_customer(text, uuid, text) to anon, authenticated;
grant execute on function public.stripe_sync_purchase(text, text, uuid, text, uuid, text, int, int) to anon, authenticated;
revoke execute on function public.payment_totals() from public, anon;
grant execute on function public.payment_totals() to authenticated;
