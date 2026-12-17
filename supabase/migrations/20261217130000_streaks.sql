-- Streaks, counted in weeks (Monday to Sunday, Eastern time).
-- Practice streak: weeks with a live class or an on-demand Video library class (counted automatically after
-- watching a while). Study streak, for trainees: weeks with study (lessons, quizzes, assignments, hours,
-- Coach practices, readings). Gentle by design: the current week never breaks a streak before it ends,
-- one missed week a calendar month is forgiven, and study streaks hold through scheduled training breaks.
-- The counting lives here so cards, the teacher list and milestone notices always agree.

-- On-demand practice: one a day per class, logged by the player once it has played long enough.
create table public.library_practices (
  user_id uuid not null references public.profiles on delete cascade default auth.uid(),
  class_id uuid not null references public.library_classes on delete cascade,
  practiced_on date not null default public.school_today(),
  minutes int not null check (minutes between 1 and 300),
  created_at timestamptz not null default now(),
  primary key (user_id, class_id, practiced_on)
);
create index library_practices_class_idx on public.library_practices (class_id);
alter table public.library_practices enable row level security;
create policy "library practice: your own, for classes you can watch" on public.library_practices
  for insert to authenticated with check (
    user_id = (select auth.uid()) and practiced_on = public.school_today()
    and exists (select 1 from public.library_classes c where c.id = class_id)
  );
create policy "library practice: yours, and teachers see all" on public.library_practices
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "active accounts only" on public.library_practices as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

-- Opening a reading from the Reading library counts as study.
create table public.reading_opens (
  user_id uuid not null references public.profiles on delete cascade default auth.uid(),
  reading_id uuid not null references public.readings on delete cascade,
  opened_on date not null default public.school_today(),
  primary key (user_id, reading_id, opened_on)
);
create index reading_opens_reading_idx on public.reading_opens (reading_id);
alter table public.reading_opens enable row level security;
create policy "reading opens: your own, for readings you can see" on public.reading_opens
  for insert to authenticated with check (
    user_id = (select auth.uid()) and opened_on = public.school_today()
    and exists (select 1 from public.readings r where r.id = reading_id)
  );
create policy "reading opens: yours, and teachers see all" on public.reading_opens
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "active accounts only" on public.reading_opens as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

-- Personal weekly goals: practices a week, and study days a week.
alter table public.profiles
  add column practice_goal smallint check (practice_goal is null or practice_goal between 1 and 14),
  add column study_goal smallint check (study_goal is null or study_goal between 1 and 7);

-- Scheduled training breaks: study streaks hold through them. A null program means both trainings.
create table public.training_breaks (
  id uuid primary key default gen_random_uuid(),
  program text check (program is null or program in ('200HR', '300HR')),
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  label text check (label is null or length(label) <= 120),
  created_by uuid references public.profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index training_breaks_created_by_idx on public.training_breaks (created_by);
alter table public.training_breaks enable row level security;
create policy "training breaks: everyone signed in reads" on public.training_breaks for select to authenticated using (true);
create policy "training breaks: teachers add" on public.training_breaks for insert to authenticated with check ((select public.is_staff()));
create policy "training breaks: teachers change" on public.training_breaks for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "training breaks: teachers remove" on public.training_breaks for delete to authenticated using ((select public.is_staff()));
create policy "active accounts only" on public.training_breaks as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

-- View as stays read-only on the new tables too.
do $$
declare t text;
begin
  foreach t in array array['library_practices', 'reading_opens', 'training_breaks'] loop
    execute format('create policy "view as is read-only: insert" on public.%I as restrictive for insert to authenticated with check (not (select public.view_only()))', t);
    execute format('create policy "view as is read-only: update" on public.%I as restrictive for update to authenticated using (not (select public.view_only()))', t);
    execute format('create policy "view as is read-only: delete" on public.%I as restrictive for delete to authenticated using (not (select public.view_only()))', t);
  end loop;
end;
$$;

create schema if not exists private;

create or replace function private.monday(d date)
returns date language sql immutable set search_path = ''
as $$ select (d - ((extract(isodow from d)::int + 6) % 7)) $$;

-- Days with practice: live classes taken and on-demand classes, one row per session.
create or replace function private.practice_sessions(p_user uuid)
returns table (day date) language sql stable security definer set search_path = ''
as $$
  select (t.starts_at at time zone 'America/New_York')::date from private.classes_taken(p_user) t
  union all
  select lp.practiced_on from public.library_practices lp where lp.user_id = p_user;
$$;

-- Days with study.
create or replace function private.study_days(p_user uuid)
returns table (day date) language sql stable security definer set search_path = ''
as $$
  select distinct d from (
    select (completed_at at time zone 'America/New_York')::date as d from public.lesson_progress where user_id = p_user
    union all select (created_at at time zone 'America/New_York')::date from public.quiz_attempts where user_id = p_user
    union all select (created_at at time zone 'America/New_York')::date from public.submissions where user_id = p_user
    union all select (created_at at time zone 'America/New_York')::date from public.practice_logs where user_id = p_user
    union all select (created_at at time zone 'America/New_York')::date from public.coach_sessions where user_id = p_user and status = 'done'
    union all select opened_on from public.reading_opens where user_id = p_user
  ) x;
$$;

-- Weeks in a row up to today. The current week counts once it has activity and never breaks the streak
-- before it's over. Weeks in `breaks` are skipped. One missing week per calendar month is forgiven.
-- Returns the length and the Monday the streak started.
create or replace function private.week_streak(p_active date[], p_breaks date[], p_today date)
returns table (weeks int, started date) language plpgsql immutable set search_path = ''
as $$
declare
  w date := private.monday(p_today);
  earliest date := (select min(x) from unnest(p_active) x);
  graced int[] := '{}';
  m int;
begin
  weeks := 0;
  started := null;
  if earliest is null then return next; return; end if;
  if not (w = any(p_active)) then w := w - 7; end if;
  while w >= private.monday(earliest) loop
    if w = any(p_active) then
      weeks := weeks + 1;
      started := w;
    elsif p_breaks is not null and w = any(p_breaks) then
      null;
    else
      m := extract(year from w)::int * 100 + extract(month from w)::int;
      if m = any(graced) or weeks = 0 then exit; end if;
      graced := graced || m;
    end if;
    w := w - 7;
  end loop;
  return next;
end;
$$;

-- Mondays of break weeks for a program.
create or replace function private.break_weeks(p_program text)
returns date[] language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(distinct private.monday(g::date)), '{}')
  from public.training_breaks b, generate_series(b.starts_on, b.ends_on, interval '1 day') g
  where b.program is null or b.program = p_program;
$$;

-- Everything the streak cards need, for the signed-in person.
create or replace function public.my_streaks()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  p public.profiles;
  today date := public.school_today();
  monday date := private.monday(public.school_today());
  pw date[];
  sw date[];
  ps record;
  ss record;
  study jsonb := null;
begin
  select * into p from public.profiles where id = me;
  if p.id is null then return null; end if;
  select coalesce(array_agg(distinct private.monday(day)), '{}') into pw from private.practice_sessions(me);
  select * into ps from private.week_streak(pw, null, today);
  if p.level in ('trainee', 'alumni') or p.role in ('teacher', 'admin') then
    select coalesce(array_agg(distinct private.monday(day)), '{}') into sw from private.study_days(me);
    select * into ss from private.week_streak(sw, private.break_weeks(p.program::text), today);
    study := jsonb_build_object(
      'weeks', ss.weeks,
      'this_week', (select count(*) from private.study_days(me) where day >= monday),
      'goal', p.study_goal,
      'on_break', monday = any(private.break_weeks(p.program::text))
    );
  end if;
  return jsonb_build_object(
    'classes', (select count(*) from private.practice_sessions(me)),
    'practice', jsonb_build_object(
      'weeks', ps.weeks,
      'this_week', (select count(*) from private.practice_sessions(me) where day >= monday),
      'goal', p.practice_goal
    ),
    'study', study
  );
end;
$$;
revoke all on function public.my_streaks() from public, anon;
grant execute on function public.my_streaks() to authenticated;

-- For teachers: each trainee's study streak, last study day, and this week's study days.
create or replace function public.study_overview()
returns table (user_id uuid, full_name text, program text, weeks int, last_day date, this_week int, on_break boolean)
language plpgsql stable security definer set search_path = ''
as $$
declare
  today date := public.school_today();
begin
  if not (select public.is_staff()) then
    raise exception 'Only teachers can see this.' using errcode = '42501';
  end if;
  return query
  select p.id, p.full_name, p.program::text,
    (select s.weeks from private.week_streak(
       (select coalesce(array_agg(distinct private.monday(d.day)), '{}') from private.study_days(p.id) d),
       private.break_weeks(p.program::text), today) s),
    (select max(d.day) from private.study_days(p.id) d),
    (select count(*)::int from private.study_days(p.id) d where d.day >= private.monday(today)),
    private.monday(today) = any(private.break_weeks(p.program::text))
  from public.profiles p
  where p.role = 'student' and p.level = 'trainee' and p.disabled_at is null and not p.is_demo
  order by p.full_name;
end;
$$;
revoke all on function public.study_overview() from public, anon;
grant execute on function public.study_overview() to authenticated;

revoke all on function private.monday(date) from public, anon, authenticated;
revoke all on function private.practice_sessions(uuid) from public, anon, authenticated;
revoke all on function private.study_days(uuid) from public, anon, authenticated;
revoke all on function private.week_streak(date[], date[], date) from public, anon, authenticated;
revoke all on function private.break_weeks(text) from public, anon, authenticated;

-- Milestones in the bell: 4, 12, 26 and 52 weeks.
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'module_opened', 'work_returned', 'announcement', 'forum_reply', 'forum_post', 'library_video', 'class_starting',
  'account_approved', 'enrolment_approved', 'payment_received', 'membership_active', 'membership_ended',
  'review_essay', 'review_hours', 'signup_request', 'enrolment_request', 'payment', 'membership_new', 'membership_cancelled',
  'coach_note', 'coach_challenge', 'ytt_interest', 'ytt_invite', 'membership_invite', 'invite_300', 'streak_milestone'
));

create or replace function private.streak_milestones(p_user uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  p public.profiles;
  today date := public.school_today();
  s record;
  words text;
begin
  select * into p from public.profiles where id = p_user;
  if p.id is null then return; end if;
  select * into s from private.week_streak(
    (select coalesce(array_agg(distinct private.monday(day)), '{}') from private.practice_sessions(p_user)), null, today);
  if s.weeks in (4, 12, 26, 52) then
    words := case s.weeks when 4 then 'A month' when 12 then 'Three months' when 26 then 'Six months' else 'A whole year' end;
    perform private.notify(p_user, 'streak_milestone', words || ' of practice',
      s.weeks || ' weeks in a row on your mat. Beautiful consistency.', '/app/classes',
      'streak:practice:' || s.weeks || ':' || s.started);
  end if;
  if p.level = 'trainee' then
    select * into s from private.week_streak(
      (select coalesce(array_agg(distinct private.monday(day)), '{}') from private.study_days(p_user)),
      private.break_weeks(p.program::text), today);
    if s.weeks in (4, 12, 26, 52) then
      words := case s.weeks when 4 then 'A month' when 12 then 'Three months' when 26 then 'Six months' else 'A whole year' end;
      perform private.notify(p_user, 'streak_milestone', words || ' of steady study',
        s.weeks || ' weeks in a row with your training. Keep going.', '/app/training',
        'streak:study:' || s.weeks || ':' || s.started);
    end if;
  end if;
end;
$$;
revoke all on function private.streak_milestones(uuid) from public, anon, authenticated;

-- The bell also checks for streak milestones.
-- The bell's work lives in private.sync_notifications since View as (public.sync_my_notifications wraps it).
create or replace function private.sync_notifications()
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

  -- Streak milestones: 4, 12, 26 and 52 weeks.
  perform private.streak_milestones(me);

  delete from public.notifications where user_id = me and dismissed_at < now() - interval '90 days';
  return (select count(*)::int from public.notifications where user_id = me and read_at is null and dismissed_at is null);
end;
$$;
revoke all on function private.sync_notifications() from public, anon, authenticated;
