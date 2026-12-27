-- Cue Coach by Radiant Soul as its own paid plan: $14.99 a month or $119 a year, sold on the web.
-- It opens the Cue Coach only (up to 10 practices a day). It doesn't give the membership's perks
-- (free live classes, the full video library) or the members' tuition discount.
-- Every account without a plan gets 2 free practices, so free accounts now see the Coach too.

alter table public.memberships drop constraint memberships_plan_check;
alter table public.memberships add constraint memberships_plan_check check (plan in ('member', 'teacher', 'coach'));

alter table public.payment_settings
  add column coach_monthly_cents int default 1499 check (coach_monthly_cents is null or coach_monthly_cents > 0),
  add column coach_yearly_cents int default 11900 check (coach_yearly_cents is null or coach_yearly_cents > 0);

insert into public.section_access (role_key, section) values ('free', 'coach') on conflict do nothing;

-- Payments keep the plan that was bought.
create or replace function public.stripe_sync_membership(p_secret text, p_user uuid, p_customer text, p_subscription text, p_status text, p_period_end timestamptz, p_plan text default 'member')
returns void language plpgsql security definer set search_path = ''
as $$
declare
  live boolean := p_status in ('active', 'trialing', 'past_due');
  chosen text := case when p_plan in ('teacher', 'coach') then p_plan else 'member' end;
begin
  perform private.check_sync_secret(p_secret);
  insert into public.memberships (user_id, stripe_customer_id, stripe_subscription_id, status, current_period_end, plan, started_at, updated_at)
    values (p_user, p_customer, p_subscription, p_status, p_period_end, chosen, case when live then now() end, now())
  on conflict (user_id) do update set
    stripe_customer_id = coalesce(excluded.stripe_customer_id, public.memberships.stripe_customer_id),
    stripe_subscription_id = coalesce(excluded.stripe_subscription_id, public.memberships.stripe_subscription_id),
    status = excluded.status, current_period_end = excluded.current_period_end, plan = excluded.plan,
    started_at = case when live then coalesce(public.memberships.started_at, now()) end,
    updated_at = now();
  perform private.refresh_access(p_user);
end;
$$;

-- Member perks come with the membership or the Teacher membership, not with Cue Coach alone.
create or replace function private.refresh_access(p_user uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  p public.profiles;
  cur public.training_enrolments;
  done public.training_enrolments;
  paid boolean;
  lvl public.account_level;
begin
  select * into p from public.profiles where id = p_user;
  if p.id is null then return; end if;
  select * into cur from public.training_enrolments where user_id = p_user and status = 'active' order by started_on desc, created_at desc limit 1;
  select * into done from public.training_enrolments where user_id = p_user and status = 'graduated' order by graduated_on desc nulls last, created_at desc limit 1;
  paid := p.membership_comp or exists (
    select 1 from public.memberships m
    where m.user_id = p_user and m.status in ('active', 'trialing', 'past_due') and m.plan in ('member', 'teacher')
  );
  lvl := case when cur.user_id is not null then 'trainee' when paid then 'member' when done.user_id is not null then 'alumni' else 'free' end;

  perform set_config('app.payment_sync', 'on', true);
  update public.profiles set
    level = lvl,
    program = coalesce(cur.training_code, done.training_code),
    cohort_id = case when cur.user_id is not null then cur.cohort_id when done.user_id is not null then done.cohort_id end,
    role = case
      when role in ('teacher', 'admin') then role
      when cur.user_id is not null or done.user_id is not null then 'student'::public.user_role
      else 'member'::public.user_role
    end
  where id = p_user
    and (level, program, cohort_id, role) is distinct from (
      lvl, coalesce(cur.training_code, done.training_code),
      case when cur.user_id is not null then cur.cohort_id when done.user_id is not null then done.cohort_id end,
      case when role in ('teacher', 'admin') then role
        when cur.user_id is not null or done.user_id is not null then 'student'::public.user_role
        else 'member'::public.user_role end);
  perform set_config('app.payment_sync', '', true);
end;
$$;
revoke all on function private.refresh_access(uuid) from public, anon, authenticated;

-- The members' tuition discount: the membership or the Teacher membership, not Cue Coach alone.
create or replace function public.price_enrolment()
returns trigger language plpgsql set search_path = ''
as $$
declare
  s public.payment_settings;
  t public.trainings;
  today date := (now() at time zone 'America/New_York')::date;
  full_price int;
  member_pct int;
  early int := 0;
  special int := 0;
  member int := 0;
  pif int := 0;
  best int := 0;
  best_name text;
begin
  select * into s from public.payment_settings limit 1;
  new.total_cents := null;
  new.discount_note := null;

  if new.program = '200HR' then
    if s.id is null then return new; end if;
    full_price := s.ytt200_full_cents;
    member_pct := s.member_ytt_percent;
    if s.ytt200_early_on and (s.ytt200_early_until is null or today <= s.ytt200_early_until) then early := coalesce(s.ytt200_early_off_cents, 0); end if;
    if new.plan = 'full' then pif := coalesce(s.ytt200_pif_off_cents, 0); end if;
  elsif new.program = '300HR' then
    if s.id is null then return new; end if;
    full_price := s.ytt300_full_cents;
    member_pct := s.member_ytt_percent;
    if s.ytt300_early_on and (s.ytt300_early_until is null or today <= s.ytt300_early_until) then early := coalesce(s.ytt300_early_off_cents, 0); end if;
    if new.plan = 'full' then pif := coalesce(s.ytt300_pif_off_cents, 0); end if;
  else
    select * into t from public.trainings where code = new.program;
    full_price := t.price_cents;
    member_pct := t.member_percent;
  end if;
  if full_price is null then return new; end if;

  if s.id is not null and s.special_on and s.special_tuition and s.special_percent is not null and (s.special_until is null or today <= s.special_until) then
    special := round(full_price * s.special_percent / 100.0)::int;
  end if;
  if member_pct is not null and exists (
    select 1 from public.memberships m
    where m.user_id = new.user_id and m.status in ('active', 'trialing', 'past_due') and m.plan in ('member', 'teacher')
  ) then
    member := round(full_price * member_pct / 100.0)::int;
  end if;

  if early > 0 and early >= special and early >= member then
    best := early; best_name := 'Early bird';
  elsif special > 0 and special >= member then
    best := special; best_name := coalesce(nullif(trim(s.special_name), ''), 'Special');
  elsif member > 0 then
    best := member; best_name := 'Members'' discount';
  end if;

  new.total_cents := greatest(full_price - best - pif, 0);
  new.discount_note := nullif(concat_ws(' · ', best_name, case when pif > 0 then 'Paying in full' end), '');
  return new;
end;
$$;

-- The public Cue Coach page shows the prices to visitors who aren't signed in.
create or replace function public.cue_coach_prices()
returns table (monthly_cents int, yearly_cents int)
language sql stable security definer set search_path = ''
as $$ select coach_monthly_cents, coach_yearly_cents from public.payment_settings limit 1; $$;
revoke all on function public.cue_coach_prices() from public;
grant execute on function public.cue_coach_prices() to anon, authenticated;
