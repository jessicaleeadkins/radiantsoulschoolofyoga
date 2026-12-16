-- The membership-to-training funnel: free community classes for everyone, class streaks and favorite
-- library classes, a teacher training interest list with automatic invitations, a members-only tuition
-- discount, the $29 Teacher membership with the Cue Coach, and a 300-hour invitation for 200-hour graduates.

-- Memberships come in two plans; the Teacher membership adds the Cue Coach.
alter table public.memberships
  add column plan text not null default 'member' check (plan in ('member', 'teacher')),
  add column started_at timestamptz;

alter table public.payment_settings
  add column teacher_monthly_cents int default 2900 check (teacher_monthly_cents is null or teacher_monthly_cents > 0),
  add column member_ytt_percent int check (member_ytt_percent is null or member_ytt_percent between 1 and 50);

drop function public.stripe_sync_membership(text, uuid, text, text, text, timestamptz);
create function public.stripe_sync_membership(
  p_secret text, p_user uuid, p_customer text, p_subscription text, p_status text, p_period_end timestamptz,
  p_plan text default 'member'
) returns void language plpgsql security definer set search_path = ''
as $$
declare
  live boolean := p_status in ('active', 'trialing', 'past_due');
  chosen text := case when p_plan = 'teacher' then 'teacher' else 'member' end;
begin
  perform private.check_sync_secret(p_secret);
  -- Let the profile guard know this level change comes from a confirmed payment.
  perform set_config('app.payment_sync', 'on', true);
  insert into public.memberships (user_id, stripe_customer_id, stripe_subscription_id, status, current_period_end, plan, started_at, updated_at)
    values (p_user, p_customer, p_subscription, p_status, p_period_end, chosen, case when live then now() end, now())
  on conflict (user_id) do update set
    stripe_customer_id = coalesce(excluded.stripe_customer_id, public.memberships.stripe_customer_id),
    stripe_subscription_id = coalesce(excluded.stripe_subscription_id, public.memberships.stripe_subscription_id),
    status = excluded.status, current_period_end = excluded.current_period_end, plan = excluded.plan,
    started_at = case when live then coalesce(public.memberships.started_at, now()) end,
    updated_at = now();
  if live then
    update public.profiles set level = 'member' where id = p_user and level = 'free';
  elsif p_status is not null then
    update public.profiles set level = 'free' where id = p_user and level = 'member';
  end if;
end;
$$;
revoke execute on function public.stripe_sync_membership(text, uuid, text, text, text, timestamptz, text) from public;
grant execute on function public.stripe_sync_membership(text, uuid, text, text, text, timestamptz, text) to anon, authenticated;

-- Free community classes: anyone can save an in-person spot, not only members.
drop policy "class reservations: members reserve in-person spots" on public.class_reservations;
create policy "class reservations: reserve in-person spots" on public.class_reservations
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.live_classes c
      where c.id = class_id and c.published and c.in_person and (c.access = 'free' or (select public.has_membership()))
    )
  );

-- Classes someone joined on the live stream, recorded when they open the stream around class time.
create table public.class_attendance (
  class_id uuid not null references public.live_classes on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (class_id, user_id)
);
create index class_attendance_user_idx on public.class_attendance (user_id);
alter table public.class_attendance enable row level security;
create policy "class attendance: own or staff read" on public.class_attendance
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "class attendance: record your own around class time" on public.class_attendance
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.live_classes c
      where c.id = class_id and c.published
        and now() between c.starts_at - interval '30 minutes' and c.starts_at + make_interval(mins => c.duration_minutes)
    )
  );
create policy "active accounts only" on public.class_attendance as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

-- Classes taken: live streams joined, plus in-person spots for classes that have started.
create or replace function private.classes_taken(p_user uuid)
returns table (class_id uuid, starts_at timestamptz) language sql stable security definer set search_path = ''
as $$
  select c.id, c.starts_at from public.class_attendance a join public.live_classes c on c.id = a.class_id where a.user_id = p_user
  union
  select c.id, c.starts_at from public.class_reservations r join public.live_classes c on c.id = r.class_id
  where r.user_id = p_user and c.starts_at <= now();
$$;

-- How many classes I've taken, and the weeks I took one in (Monday dates, Eastern), for streaks.
create or replace function public.my_practice()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'classes', (select count(*) from private.classes_taken((select auth.uid()))),
    'weeks', coalesce((
      select jsonb_agg(w order by w desc) from (
        select distinct date_trunc('week', t.starts_at at time zone 'America/New_York')::date as w
        from private.classes_taken((select auth.uid())) t
      ) x
    ), '[]'::jsonb)
  );
$$;
revoke all on function public.my_practice() from public, anon;
grant execute on function public.my_practice() to authenticated;

-- Favorite library classes.
create table public.library_favorites (
  user_id uuid not null references public.profiles on delete cascade,
  class_id uuid not null references public.library_classes on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, class_id)
);
alter table public.library_favorites enable row level security;
create policy "library favorites: your own" on public.library_favorites
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "active accounts only" on public.library_favorites as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

-- People interested in teacher training. Staff see the list and mark who they've contacted.
create table public.ytt_interest (
  user_id uuid primary key references public.profiles on delete cascade,
  program text not null default '200HR' check (program in ('200HR', '300HR')),
  created_at timestamptz not null default now(),
  contacted_at timestamptz
);
alter table public.ytt_interest enable row level security;
create policy "training interest: own or staff read" on public.ytt_interest
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "training interest: add your own" on public.ytt_interest
  for insert to authenticated with check (user_id = (select auth.uid()) and contacted_at is null);
create policy "training interest: staff mark contacted" on public.ytt_interest
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "training interest: take it back, or staff remove" on public.ytt_interest
  for delete to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "active accounts only" on public.ytt_interest as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'module_opened', 'work_returned', 'announcement', 'forum_reply', 'forum_post', 'library_video', 'class_starting',
  'account_approved', 'enrolment_approved', 'payment_received', 'membership_active', 'membership_ended',
  'review_essay', 'review_hours', 'signup_request', 'enrolment_request', 'payment', 'membership_new', 'membership_cancelled',
  'coach_note', 'coach_challenge', 'ytt_interest', 'ytt_invite', 'membership_invite', 'invite_300'
));

-- Tell teachers and admins when someone asks about teacher training.
create or replace function private.notify_interest()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare who text;
begin
  select coalesce(nullif(trim(full_name), ''), email, 'Someone') into who from public.profiles where id = new.user_id;
  perform private.notify(s.id, 'ytt_interest', who || ' is interested in teacher training',
    case when new.program = '300HR' then 'Embodiment 300-hour' else 'Radiance 200-hour' end, '/teach/interest', 'interest:' || new.user_id)
  from public.profiles s where s.role in ('teacher', 'admin') and s.disabled_at is null;
  return new;
end;
$$;
create trigger ytt_interest_notify after insert on public.ytt_interest
  for each row execute function private.notify_interest();

-- Graduates of the 200-hour training are invited to the 300-hour training and the Teacher membership.
create or replace function private.invite_graduate()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if old.level = 'trainee' and new.level = 'alumni' and new.program = '200HR' then
    perform private.notify(new.id, 'invite_300', 'Congratulations, graduate!',
      'Keep growing with the Embodiment 300-hour training, or keep practicing with the Cue Coach in the Teacher membership.',
      '/app/enrol', 'invite-300');
  end if;
  return new;
end;
$$;
create trigger profiles_invite_graduate after update of level on public.profiles
  for each row execute function private.invite_graduate();

-- Members-only tuition discount. Early bird, a special and the members' discount don't add up:
-- the biggest one applies. Paying in full is taken off on top.
create or replace function public.price_enrolment()
returns trigger language plpgsql set search_path = ''
as $$
declare
  s public.payment_settings;
  today date := (now() at time zone 'America/New_York')::date;
  full_price int;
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
  if s.member_ytt_percent is not null and exists (
    select 1 from public.memberships m where m.user_id = new.user_id and m.status in ('active', 'trialing', 'past_due')
  ) then
    member := round(full_price * s.member_ytt_percent / 100.0)::int;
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

-- Members and graduates get the Cue Coach section: a 3-practice trial, or more with the Teacher membership.
insert into public.section_access (role_key, section) values ('member', 'coach'), ('alumni', 'coach')
  on conflict do nothing;

-- Invitations added when the person next looks.
create or replace function public.sync_my_notifications()
returns int language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  p public.profiles;
  joined date;
  taken int;
  since timestamptz;
  pct int;
  monthly int;
begin
  if me is null then return 0; end if;
  select * into p from public.profiles where id = me;
  if p.id is null then return 0; end if;
  joined := (p.created_at at time zone 'America/New_York')::date;

  if p.role = 'student' and p.level = 'trainee' then
    perform private.notify(me, 'module_opened', 'Module ' || m.number || ' is open', m.title, '/app/training/' || m.id, 'module:' || m.id)
    from public.module_dates_for(me) d join public.modules m on m.id = d.module_id
    where d.opens_on is not null and d.opens_on <= public.school_today()
      and d.opens_on >= greatest(public.school_today() - 14, joined);
  end if;

  perform private.notify(me, 'class_starting', c.title || ' starts soon',
    'Today at ' || to_char(c.starts_at at time zone 'America/New_York', 'FMHH12:MI am') || ' Eastern', '/app/classes', 'live:' || c.id)
  from public.live_classes c
  where c.published and c.starts_at > now() and c.starts_at <= now() + interval '60 minutes'
    and (c.access = 'free' or p.role in ('teacher', 'admin') or p.level in ('member', 'trainee', 'alumni')
      or exists (select 1 from public.purchases pu where pu.user_id = me and pu.item_id = c.id));

  if p.role = 'student' and p.level in ('free', 'member') then
    select count(*) into taken from private.classes_taken(me);
    select member_ytt_percent, membership_monthly_cents into pct, monthly from public.payment_settings limit 1;

    -- After a first class on a free account: an invitation to membership.
    if p.level = 'free' and taken >= 1 and monthly is not null then
      perform private.notify(me, 'membership_invite', 'Enjoyed class?',
        'Members take every live class and workshop, in person or on the live stream, for $' || (monthly / 100) ||
        ' a month. Every membership funds scholarships.', '/app/settings#membership', 'membership-invite');
    end if;

    -- Members who keep coming: an invitation to teacher training.
    if p.level = 'member' and not exists (select 1 from public.ytt_interest i where i.user_id = me) then
      select started_at into since from public.memberships where user_id = me and status in ('active', 'trialing', 'past_due');
      if taken >= 8 or since <= now() - interval '60 days' then
        perform private.notify(me, 'ytt_invite', 'You''re invited to teacher training',
          concat_ws(' ',
            case when pct is not null then 'As a member you save ' || pct || '% on tuition.' end,
            'Scholarships are available too. See how the Radiance 200-hour training works.'),
          '/app/enrol', 'ytt-invite');
      end if;
    end if;
  end if;

  delete from public.notifications where user_id = me and dismissed_at < now() - interval '90 days';
  return (select count(*)::int from public.notifications where user_id = me and read_at is null and dismissed_at is null);
end;
$$;
revoke all on function public.sync_my_notifications() from public, anon;
grant execute on function public.sync_my_notifications() to authenticated;
