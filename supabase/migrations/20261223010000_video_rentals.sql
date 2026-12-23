-- Videos for free accounts: every video is locked until bought. A free account can watch one for 48 hours
-- (a rental) or keep it for good. Members, trainees, graduates and staff watch everything.

alter table public.purchases drop constraint purchases_kind_check;
alter table public.purchases add constraint purchases_kind_check
  check (kind in ('membership', 'class', 'workshop', 'library', 'library_rental', 'ytt_full', 'ytt_deposit', 'ytt_plan', 'ytt_balance'));
alter table public.purchases add column expires_at timestamptz;
alter table public.payment_settings add column video_rental_cents int not null default 1200 check (video_rental_cents between 0 and 1000000);

-- A purchase counts while it hasn't run out (only rentals run out).
create or replace function public.has_purchased(p_item uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.purchases
    where user_id = (select auth.uid()) and item_id = p_item and (expires_at is null or expires_at > now())
  );
$$;

-- Rentals run out 48 hours after they're paid for.
create or replace function public.stripe_sync_purchase(p_secret text, p_session text, p_user uuid, p_kind text, p_item uuid, p_attendance text, p_amount integer, p_list integer)
returns void language plpgsql security definer set search_path = ''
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

  insert into public.purchases (stripe_session_id, user_id, kind, item_id, attendance, amount_cents, list_cents, expires_at)
    values (p_session, p_user, p_kind, p_item, p_attendance, p_amount, p_list,
      case when p_kind = 'library_rental' then now() + interval '48 hours' end)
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

-- No video plays on a free account until it's bought or rented (videos marked free included).
drop policy "library: read what your level includes" on public.library_classes;
create policy "library: read what your level includes" on public.library_classes
  for select to authenticated using (
    (select public.is_staff())
    or (published and (
      (select public.has_membership())
      or public.has_purchased(id)
      or exists (select 1 from public.live_classes lc where lc.recording_class_id = library_classes.id and public.has_purchased(lc.id))
    ))
  );

-- What the library offers, for anyone signed in: unlocked or not, and until when a rental lasts.
drop function public.library_catalog();
create function public.library_catalog()
returns table (id uuid, title text, description text, duration_minutes int, style text, access public.library_access, created_at timestamptz, unlocked boolean, watch_until timestamptz)
language sql stable security definer set search_path = ''
as $$
  select l.id, l.title, l.description, l.duration_minutes, l.style, l.access, l.created_at,
    k.forever or k.rented_until is not null,
    case when k.forever then null else k.rented_until end
  from public.library_classes l
  cross join lateral (
    select
      public.has_membership()
        or exists (select 1 from public.purchases p where p.user_id = (select auth.uid()) and p.item_id = l.id and p.expires_at is null)
        or exists (select 1 from public.live_classes lc where lc.recording_class_id = l.id and public.has_purchased(lc.id)) as forever,
      (select max(p.expires_at) from public.purchases p
        where p.user_id = (select auth.uid()) and p.item_id = l.id and p.expires_at > now()) as rented_until
  ) k
  where l.published and public.is_active();
$$;
revoke execute on function public.library_catalog() from public, anon;
grant execute on function public.library_catalog() to authenticated;
