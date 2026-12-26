-- Who's in which training. A person can be in one training and a graduate of another, so each training they
-- belong to is its own row: in training ('active') or graduated.
--
-- Roles: Member (takes classes; free or the monthly membership), Student (in at least one training, or a
-- graduate of one), Teacher (trains the students), Admin. A member or student's role, and their account level,
-- follow from their trainings and membership:
--   level 'trainee'  in a training now: member perks included (free live classes, the full video library)
--   level 'member'   pays for the membership (or has it from the school), and isn't in a training now
--   level 'alumni'   graduated, no membership: keeps their training's content to look back on, no member perks
--   level 'free'     none of these
-- profiles.program and cohort_id keep pointing at their current training (or the last one they finished).

create table public.training_enrolments (
  user_id uuid not null references public.profiles on delete cascade,
  training_code text not null references public.trainings (code),
  status text not null default 'active' check (status in ('active', 'graduated')),
  cohort_id uuid references public.cohorts on delete set null,
  started_on date not null default (now() at time zone 'America/New_York')::date,
  graduated_on date,
  created_at timestamptz not null default now(),
  primary key (user_id, training_code)
);
create index training_enrolments_training_idx on public.training_enrolments (training_code);
create index training_enrolments_cohort_idx on public.training_enrolments (cohort_id);

-- A group has to be one of the training's own groups.
create or replace function private.enrolment_cohort_matches()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.cohort_id is not null and (select program from public.cohorts where id = new.cohort_id) is distinct from new.training_code then
    raise exception 'That group is for a different training.' using errcode = '23514';
  end if;
  if new.status = 'graduated' and new.graduated_on is null then
    new.graduated_on := (now() at time zone 'America/New_York')::date;
  elsif new.status = 'active' then
    new.graduated_on := null;
  end if;
  return new;
end;
$$;
create trigger training_enrolments_check before insert or update on public.training_enrolments
  for each row execute function private.enrolment_cohort_matches();

alter table public.training_enrolments enable row level security;
create policy "enrolments: own or staff read" on public.training_enrolments for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "enrolments: admins add" on public.training_enrolments for insert to authenticated with check ((select public.is_admin()));
create policy "enrolments: admins change" on public.training_enrolments for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "enrolments: admins remove" on public.training_enrolments for delete to authenticated using ((select public.is_admin()));
create policy "active accounts only" on public.training_enrolments as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));
create policy "view as is read-only: insert" on public.training_enrolments as restrictive for insert to authenticated with check (not (select public.view_only()));
create policy "view as is read-only: update" on public.training_enrolments as restrictive for update to authenticated using (not (select public.view_only()));
create policy "view as is read-only: delete" on public.training_enrolments as restrictive for delete to authenticated using (not (select public.view_only()));

-- The school can give someone the membership without a card.
alter table public.profiles add column membership_comp boolean not null default false;

-- Everyone already in a training, or a graduate of one, gets their row.
insert into public.training_enrolments (user_id, training_code, status, cohort_id, graduated_on)
  select id, program, case when level = 'trainee' then 'active' else 'graduated' end, cohort_id,
    case when level = 'alumni' then (now() at time zone 'America/New_York')::date end
  from public.profiles
  where program is not null and level in ('trainee', 'alumni')
on conflict do nothing;

-- Work out a person's role (for members and students), level, program and group from their trainings and membership.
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
    select 1 from public.memberships m where m.user_id = p_user and m.status in ('active', 'trialing', 'past_due')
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

create or replace function private.enrolments_changed()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform private.refresh_access(coalesce(new.user_id, old.user_id));
  if tg_op = 'UPDATE' and old.user_id is distinct from new.user_id then perform private.refresh_access(old.user_id); end if;
  return null;
end;
$$;
create trigger training_enrolments_refresh after insert or update or delete on public.training_enrolments
  for each row execute function private.enrolments_changed();

create or replace function private.membership_changed()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform private.refresh_access(new.user_id);
  return null;
end;
$$;
create trigger memberships_refresh_access after insert or update of status on public.memberships
  for each row execute function private.membership_changed();

-- When an admin switches someone between member/student and staff, or gives or takes the free membership.
create or replace function private.profile_access_changed()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if pg_trigger_depth() = 1 then
    perform private.refresh_access(new.id);
  end if;
  return null;
end;
$$;
create trigger profiles_refresh_access after update of role, membership_comp on public.profiles
  for each row execute function private.profile_access_changed();

-- Setting someone's level and training directly on their profile (older screens, demo accounts) puts them in
-- that training too, so the two never disagree.
create or replace function private.profile_training_set()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(current_setting('app.payment_sync', true), '') = 'on' or new.program is null then
    return null;
  end if;
  if new.level in ('trainee', 'alumni')
    and (tg_op = 'INSERT' or (new.level, new.program, new.cohort_id) is distinct from (old.level, old.program, old.cohort_id)) then
    insert into public.training_enrolments (user_id, training_code, status, cohort_id)
      values (new.id, new.program, case when new.level = 'trainee' then 'active' else 'graduated' end, new.cohort_id)
    on conflict (user_id, training_code) do update set
      status = excluded.status, cohort_id = excluded.cohort_id;
  end if;
  return null;
end;
$$;
create trigger profiles_training_set after insert or update of level, program, cohort_id on public.profiles
  for each row execute function private.profile_training_set();

-- Everyone's role and level now follow the rules above (people with no training become Members).
select private.refresh_access(id) from public.profiles;

-- New sign-ups are Members.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, level, role)
  values (new.id, lower(new.email), new.raw_user_meta_data ->> 'full_name', 'free', 'member');
  return new;
end;
$$;

-- Only admins give the free membership.
create or replace function public.guard_profile_columns()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and coalesce(current_setting('app.payment_sync', true), '') <> 'on' then
    if new.role is distinct from old.role and not public.is_admin() then
      raise exception 'only admins can change roles' using errcode = '42501';
    end if;
    if new.custom_role is distinct from old.custom_role and not public.is_admin() then
      raise exception 'only admins can change roles' using errcode = '42501';
    end if;
    if new.disabled_at is distinct from old.disabled_at and not public.is_admin() then
      raise exception 'only admins can turn accounts on or off' using errcode = '42501';
    end if;
    if new.is_demo is distinct from old.is_demo and not public.is_admin() then
      raise exception 'only admins can mark demo accounts' using errcode = '42501';
    end if;
    if new.membership_comp is distinct from old.membership_comp and not public.is_admin() then
      raise exception 'only admins can give the membership' using errcode = '42501';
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

-- Payments: a membership changes the level through refresh_access (a trainee who joins stays a trainee).
create or replace function public.stripe_sync_membership(p_secret text, p_user uuid, p_customer text, p_subscription text, p_status text, p_period_end timestamptz, p_plan text default 'member')
returns void language plpgsql security definer set search_path = ''
as $$
declare
  live boolean := p_status in ('active', 'trialing', 'past_due');
  chosen text := case when p_plan = 'teacher' then 'teacher' else 'member' end;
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

-- Paying for a teacher training puts them in it.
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
    insert into public.training_enrolments (user_id, training_code, status, cohort_id)
      values (p_user, e.program, 'active', e.cohort_id)
    on conflict (user_id, training_code) do update set status = 'active', cohort_id = coalesce(excluded.cohort_id, public.training_enrolments.cohort_id);
  end if;
end;
$$;

-- Member perks (free live classes, the full video library) come with the membership, being in a training now,
-- or staff. Graduates need the membership for them.
create or replace function public.has_membership()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and (level in ('member', 'trainee') or role in ('teacher', 'admin'))
  );
$$;

-- A training's content: staff, and anyone in it or a graduate of it.
create or replace function public.can_access_program(p text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles pr
    where pr.id = (select auth.uid()) and pr.disabled_at is null
      and (pr.role in ('teacher', 'admin')
        or exists (select 1 from public.training_enrolments e where e.user_id = pr.id and e.training_code = p))
  );
$$;

-- School spaces in Community: staff, and anyone in or graduated from a training.
create or replace function public.is_school_member()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles pr
    where pr.id = (select auth.uid())
      and (pr.role in ('teacher', 'admin') or exists (select 1 from public.training_enrolments e where e.user_id = pr.id))
  );
$$;

-- Assists practice: staff and the 300-hour's students and graduates.
create or replace function public.can_practice_assists()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.disabled_at is null
      and (p.role in ('teacher', 'admin') or exists (
        select 1 from public.training_enrolments e where e.user_id = p.id and e.training_code = '300HR'))
  );
$$;

-- Coach challenges: staff, and anyone in that training now (and that group, when it names one).
create or replace function public.challenge_is_for(p_challenge public.coach_challenges, p_user uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_user and p.disabled_at is null
      and (p.role in ('teacher', 'admin') or exists (
        select 1 from public.training_enrolments e
        where e.user_id = p.id and e.status = 'active'
          and (p_challenge.program is null or e.training_code = p_challenge.program)
          and (p_challenge.cohort_id is null or e.cohort_id = p_challenge.cohort_id)))
  );
$$;

-- The menu: what the person's role and level open, plus Training for anyone with a training to look back on.
create or replace function public.my_sections()
returns text[] language sql stable security definer set search_path = ''
as $$
  select case
    when p.role = 'admin' then array['classes', 'coach', 'community', 'hours', 'library', 'teach_classes', 'teach_curriculum', 'teach_review', 'training']
    else (
      select coalesce(array_agg(distinct s order by s), '{}')
      from (
        select a.section s from public.section_access a
          where a.role_key = coalesce(p.custom_role, case when p.role = 'teacher' then 'teacher' else p.level::text end)
        union
        select 'training' where exists (select 1 from public.training_enrolments e where e.user_id = p.id)
      ) x
    )
  end
  from public.profiles p where p.id = (select auth.uid());
$$;

-- Readings: staff see every training's; students see their trainings' (and the 300-hour's include the 200-hour's).
create or replace function public.my_reading_programs()
returns text[] language sql stable security definer set search_path = ''
as $$
  select case
    when p.role in ('teacher', 'admin') then (select coalesce(array_agg(t.code), array[]::text[]) from public.trainings t)
    else (
      select coalesce(array_agg(distinct c), array[]::text[]) from (
        select e.training_code c from public.training_enrolments e where e.user_id = p.id
        union select '200HR' where exists (select 1 from public.training_enrolments e where e.user_id = p.id and e.training_code = '300HR')
      ) x
    )
  end
  from public.profiles p where p.id = (select auth.uid());
$$;

-- When each module opens for someone: by their place in that module's training.
create or replace function public.module_dates_for(p_user uuid)
returns table (module_id uuid, opens_on date)
language sql stable security definer set search_path = ''
as $$
  select m.id,
    case
      when pr.role in ('teacher', 'admin') then
        coalesce((select min(d.opens_on) from public.cohort_module_dates d where d.module_id = m.id), m.opens_on)
      when e.user_id is null then null
      when exists (select 1 from public.student_module_dates o where o.user_id = pr.id and o.module_id = m.id) then
        (select o.opens_on from public.student_module_dates o where o.user_id = pr.id and o.module_id = m.id)
      when e.status = 'graduated' then date '2000-01-01'
      when exists (select 1 from public.trainings t where t.code = m.program and t.pacing = 'self_paced') then date '2000-01-01'
      when e.cohort_id is not null then
        (select d.opens_on from public.cohort_module_dates d where d.module_id = m.id and d.cohort_id = e.cohort_id)
      else m.opens_on
    end
  from public.profiles pr
  cross join public.modules m
  left join public.training_enrolments e on e.user_id = pr.id and e.training_code = m.program
  where pr.id = p_user and (p_user = (select auth.uid()) or public.is_staff());
$$;

-- Finishing the 200-hour brings an invitation to the 300-hour.
drop trigger profiles_invite_graduate on public.profiles;
create or replace function private.invite_graduate()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'graduated' and old.status = 'active' and new.training_code = '200HR'
    and not exists (select 1 from public.training_enrolments e where e.user_id = new.user_id and e.training_code = '300HR') then
    perform private.notify(new.user_id, 'invite_300', 'Congratulations, graduate!',
      'Keep growing with the Embodiment 300-hour training, or keep practicing with the Cue Coach in the Teacher membership.',
      '/app/enrol', 'invite-300');
  end if;
  return new;
end;
$$;
create trigger training_enrolments_invite_graduate after update of status on public.training_enrolments
  for each row execute function private.invite_graduate();

-- Notifications: members and students get the member invitations; class reminders follow member perks.
create or replace function private.sync_notifications()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    and (c.access = 'free' or p.role in ('teacher', 'admin') or p.level in ('member', 'trainee')
      or exists (select 1 from public.purchases pu where pu.user_id = me and pu.item_id = c.id));

  if p.role in ('member', 'student') and p.level in ('free', 'member') then
    select count(*) into taken from private.classes_taken(me);
    select member_ytt_percent, membership_monthly_cents into pct, monthly from public.payment_settings limit 1;

    if p.level = 'free' and taken >= 1 and monthly is not null then
      perform private.notify(me, 'membership_invite', 'Enjoyed class?',
        'Members take every live class and workshop, in person or on the live stream, for $' || (monthly / 100) ||
        ' a month. Every membership funds scholarships.', '/app/settings#membership', 'membership-invite');
    end if;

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

  perform private.streak_milestones(me);

  delete from public.notifications where user_id = me and dismissed_at < now() - interval '90 days';
  return (select count(*)::int from public.notifications where user_id = me and read_at is null and dismissed_at is null);
end;
$function$;

-- Recorded lectures count toward hours for anyone in (or a graduate of) that recording's training.
create or replace function public.log_recording_watched(p_recording uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := (select auth.uid());
  p public.profiles;
  r record;
  made uuid;
begin
  if (select public.view_only()) then
    raise exception 'View as is read-only' using errcode = '42501';
  end if;
  select * into p from public.profiles where id = me;
  if p.id is null or p.disabled_at is not null then
    raise exception 'Please sign in again.' using errcode = '42501';
  end if;
  select lr.id, lr.title, lr.minutes, lr.category_id, lr.program into r
    from public.lecture_recordings lr
   where lr.id = p_recording and lr.published and public.can_access_program(lr.program)
     and (lr.module_id is null or public.module_is_open(lr.module_id));
  if r.id is null then
    raise exception 'We couldn''t find that recording.' using errcode = 'P0002';
  end if;
  if p.role in ('teacher', 'admin') or not exists (
    select 1 from public.training_enrolments e where e.user_id = me and e.training_code = r.program) then
    return 'not_counted';
  end if;
  insert into public.practice_logs (user_id, program, kind, minutes, logged_on, note, category_id, contact, status, request_id, recording_id)
  values (me, r.program, 'recording', r.minutes, public.school_today(), 'Recorded lecture: ' || r.title, r.category_id, true, 'pending',
          gen_random_uuid(), r.id)
  on conflict do nothing
  returning id into made;
  return case when made is null then 'already' else 'logged' end;
end;
$function$;

-- A log goes to the training it names when they're in it; otherwise to their current training.
create or replace function public.practice_log_program()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  assigned text;
begin
  if tg_op = 'INSERT' then
    if new.program is not null and exists (
      select 1 from public.training_enrolments e where e.user_id = new.user_id and e.training_code = new.program) then
      return new;
    end if;
    select program into assigned from public.profiles where id = new.user_id;
    if assigned is null then
      raise exception 'not enrolled in a program' using errcode = '42501';
    end if;
    new.program := assigned;
  elsif new.program is distinct from old.program or new.user_id is distinct from old.user_id then
    raise exception 'a log''s program and owner cannot change' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.practice_log_program() from anon, authenticated, public;

-- The built-in access roles, named the way people are now.
update public.access_roles set name = 'Member · free' where key = 'free';
update public.access_roles set name = 'Member · with membership' where key = 'member';
update public.access_roles set name = 'Student · in training' where key = 'trainee';
update public.access_roles set name = 'Student · graduate' where key = 'alumni';
