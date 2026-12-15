-- Pricing options: a pay-in-full discount and an early bird for each training, and one special
-- (a percent off, on or off) for tuition and/or classes. A student's tuition is worked out when
-- they ask to join, so the offer they saw holds even if it ends before they're approved.

alter table public.payment_settings
  add column ytt200_pif_off_cents int check (ytt200_pif_off_cents >= 0),
  add column ytt300_pif_off_cents int check (ytt300_pif_off_cents >= 0),
  add column ytt200_early_on boolean not null default false,
  add column ytt200_early_off_cents int check (ytt200_early_off_cents >= 0),
  add column ytt200_early_until date,
  add column ytt300_early_on boolean not null default false,
  add column ytt300_early_off_cents int check (ytt300_early_off_cents >= 0),
  add column ytt300_early_until date,
  add column special_on boolean not null default false,
  add column special_name text check (special_name is null or length(special_name) <= 60),
  add column special_percent int check (special_percent between 1 and 90),
  add column special_until date,
  add column special_tuition boolean not null default true,
  add column special_classes boolean not null default true;

alter table public.enrolments
  add column total_cents int check (total_cents >= 0),
  add column discount_note text;

-- What this student pays for the training, from today's offers (Eastern time).
create or replace function public.price_enrolment()
returns trigger language plpgsql set search_path = ''
as $$
declare
  s public.payment_settings;
  today date := (now() at time zone 'America/New_York')::date;
  full_price int;
  early int := 0;
  special int := 0;
  pif int := 0;
  best int := 0;
  best_name text;
begin
  select * into s from public.payment_settings limit 1;
  new.total_cents := null;
  new.discount_note := null;
  if s.id is null then return new; end if;

  if new.program = '200HR' then
    full_price := s.ytt200_full_cents;
    if s.ytt200_early_on and (s.ytt200_early_until is null or today <= s.ytt200_early_until) then early := coalesce(s.ytt200_early_off_cents, 0); end if;
    if new.plan = 'full' then pif := coalesce(s.ytt200_pif_off_cents, 0); end if;
  else
    full_price := s.ytt300_full_cents;
    if s.ytt300_early_on and (s.ytt300_early_until is null or today <= s.ytt300_early_until) then early := coalesce(s.ytt300_early_off_cents, 0); end if;
    if new.plan = 'full' then pif := coalesce(s.ytt300_pif_off_cents, 0); end if;
  end if;
  if full_price is null then return new; end if;

  if s.special_on and s.special_tuition and s.special_percent is not null and (s.special_until is null or today <= s.special_until) then
    special := round(full_price * s.special_percent / 100.0)::int;
  end if;
  -- Early bird and a special don't add up: the bigger one applies.
  if early > 0 and early >= special then
    best := early; best_name := 'Early bird';
  elsif special > 0 then
    best := special; best_name := coalesce(nullif(trim(s.special_name), ''), 'Special');
  end if;

  new.total_cents := greatest(full_price - best - pif, 0);
  new.discount_note := nullif(concat_ws(' · ', best_name, case when pif > 0 then 'Paying in full' end), '');
  return new;
end;
$$;
create trigger enrolments_price before insert on public.enrolments
  for each row execute function public.price_enrolment();

-- Payments toward an enrolment count once, and the first one enrols. A scholarship gift paid
-- with tuition is kept in the payment but doesn't count toward the tuition owed.
create or replace function public.stripe_sync_purchase(
  p_secret text, p_session text, p_user uuid, p_kind text, p_item uuid, p_attendance text, p_amount int, p_list int
) returns void language plpgsql security definer set search_path = ''
as $$
declare
  e public.enrolments;
  inserted boolean;
begin
  perform private.check_sync_secret(p_secret);
  if p_kind like 'ytt_%' then
    select * into e from public.enrolments where id = p_item;
    if e.id is null or e.user_id is distinct from p_user or e.status not in ('approved', 'enrolled') then
      raise exception 'That payment doesn''t match an approved enrolment.' using errcode = '22023';
    end if;
  end if;

  insert into public.purchases (stripe_session_id, user_id, kind, item_id, attendance, amount_cents, list_cents)
    values (p_session, p_user, p_kind, p_item, p_attendance, p_amount, p_list)
  on conflict (stripe_session_id) do nothing;
  get diagnostics inserted = row_count;

  if inserted and p_kind like 'ytt_%' then
    update public.enrolments set paid_cents = paid_cents + least(p_amount, coalesce(p_list, p_amount)), status = 'enrolled' where id = e.id;
    perform set_config('app.payment_sync', 'on', true);
    update public.profiles
      set level = case when level in ('free', 'member') then 'trainee'::public.account_level else level end,
          program = e.program,
          cohort_id = coalesce(e.cohort_id, cohort_id)
      where id = p_user and role = 'student';
  end if;
end;
$$;
