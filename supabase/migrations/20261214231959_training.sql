-- Training: modules, lessons, lesson progress, assignments, submissions.
-- Plus: only admins change roles; read helpers for program access.

create type public.lesson_kind as enum ('youtube', 'canva', 'reading', 'link');
create type public.submission_status as enum ('submitted', 'passed', 'needs_revision');

-- Helpers ---------------------------------------------------------------------
create or replace function public.school_today()
returns date language sql stable set search_path = ''
as $$ select (now() at time zone 'America/New_York')::date $$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;

-- Staff see every program; trainees and alumni see their own program.
create or replace function public.can_access_program(p public.program_code)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and (role in ('teacher', 'admin') or (program = p and level in ('trainee', 'alumni')))
  );
$$;

revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.can_access_program(public.program_code) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.can_access_program(public.program_code) to authenticated;
grant execute on function public.school_today() to authenticated;

-- Only admins change anyone's role. Staff still manage level, program and cohort.
create or replace function public.guard_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null then
    if new.role is distinct from old.role and not public.is_admin() then
      raise exception 'only admins can change roles' using errcode = '42501';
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

-- Tables ----------------------------------------------------------------------
create table public.modules (
  id uuid primary key default gen_random_uuid(),
  program public.program_code not null,
  number int not null check (number > 0),
  title text not null,
  opens_on date,  -- null = not scheduled yet (closed to students)
  unique (program, number)
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules on delete restrict,
  title text not null check (length(trim(title)) > 0),
  kind public.lesson_kind not null,
  url text,
  body text,
  content_note text,
  sort int not null default 0,
  published boolean not null default true,
  created_by uuid references public.profiles,
  created_at timestamptz not null default now(),
  check (kind = 'reading' or url is not null)
);
create index lessons_module_id_idx on public.lessons (module_id, sort);
create index lessons_created_by_idx on public.lessons (created_by);

create table public.lesson_progress (
  user_id uuid not null references public.profiles on delete cascade,
  lesson_id uuid not null references public.lessons on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
create index lesson_progress_lesson_id_idx on public.lesson_progress (lesson_id);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.modules on delete restrict,
  title text not null check (length(trim(title)) > 0),
  instructions text not null default '',
  due_on date,
  sort int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now()
);
create index assignments_module_id_idx on public.assignments (module_id, sort);

-- Every submission is kept; the newest one per assignment and student is the current one.
create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments on delete restrict,
  user_id uuid not null references public.profiles on delete cascade,
  body text not null check (length(trim(body)) > 0),
  status public.submission_status not null default 'submitted',
  feedback text,
  reviewed_by uuid references public.profiles,
  reviewed_at timestamptz,
  request_id uuid not null unique,
  created_at timestamptz not null default now()
);
create index submissions_assignment_user_idx on public.submissions (assignment_id, user_id, created_at desc);
create index submissions_user_id_idx on public.submissions (user_id);
create index submissions_reviewed_by_idx on public.submissions (reviewed_by);
create index submissions_pending_idx on public.submissions (status) where status = 'submitted';

-- Row-level security ----------------------------------------------------------
alter table public.modules enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;

create policy "modules: program members read" on public.modules
  for select to authenticated using ((select public.can_access_program(program)));
create policy "modules: staff insert" on public.modules
  for insert to authenticated with check ((select public.is_staff()));
create policy "modules: staff update" on public.modules
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

-- Students see published lessons of open modules in their program; staff see everything.
create policy "lessons: read when open" on public.lessons
  for select to authenticated using (
    (select public.is_staff())
    or (published and exists (
      select 1 from public.modules m
      where m.id = module_id and public.can_access_program(m.program)
        and m.opens_on is not null and m.opens_on <= public.school_today()
    ))
  );
create policy "lessons: staff insert" on public.lessons
  for insert to authenticated with check ((select public.is_staff()));
create policy "lessons: staff update" on public.lessons
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

create policy "assignments: read when open" on public.assignments
  for select to authenticated using (
    (select public.is_staff())
    or (published and exists (
      select 1 from public.modules m
      where m.id = module_id and public.can_access_program(m.program)
        and m.opens_on is not null and m.opens_on <= public.school_today()
    ))
  );
create policy "assignments: staff insert" on public.assignments
  for insert to authenticated with check ((select public.is_staff()));
create policy "assignments: staff update" on public.assignments
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

create policy "lesson_progress: read own or staff" on public.lesson_progress
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "lesson_progress: mark own" on public.lesson_progress
  for insert to authenticated with check (
    user_id = (select auth.uid()) and exists (select 1 from public.lessons l where l.id = lesson_id)
  );
create policy "lesson_progress: unmark own" on public.lesson_progress
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "submissions: read own or staff" on public.submissions
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "submissions: student submits own" on public.submissions
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and status = 'submitted' and feedback is null and reviewed_by is null and reviewed_at is null
    and exists (select 1 from public.assignments a where a.id = assignment_id)
  );
create policy "submissions: staff review" on public.submissions
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

-- Reviews change only the review fields.
create or replace function public.guard_submission_columns()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id
    or new.assignment_id is distinct from old.assignment_id
    or new.body is distinct from old.body
    or new.request_id is distinct from old.request_id then
    raise exception 'a submission''s content cannot change' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger submissions_guard_columns before update on public.submissions
  for each row execute function public.guard_submission_columns();
revoke all on function public.guard_submission_columns() from anon, authenticated, public;

-- Modules (titles from the student manuals; open dates set by staff) ---------
insert into public.modules (program, number, title, opens_on) values
  ('200HR', 1, 'Yoga Philosophy & History', '2026-10-18'),
  ('200HR', 2, 'Asana & Anatomy', null),
  ('200HR', 3, 'Pranayama & Meditation', null),
  ('200HR', 4, 'Props & Inclusivity', null),
  ('200HR', 5, 'Teaching Off the Mat', null),
  ('300HR', 1, 'Beyond Knowledge into Embodiment: Advanced Yoga Philosophy', '2026-10-18'),
  ('300HR', 2, 'Psychology, Neuroscience, and Yoga', null),
  ('300HR', 3, 'Trauma and Nervous System Informed Teaching', null),
  ('300HR', 4, 'Advanced Western Anatomy', null),
  ('300HR', 5, 'Beyond the Physical: Subtle Anatomy and Energetics', null),
  ('300HR', 6, 'Hands-On Assists and Trauma-Aware Touch', null),
  ('300HR', 7, 'Yoga as Collective Care: Social Justice, Ethics, and Cultural Responsibility', null),
  ('300HR', 8, 'Intention, Experience, and Integration: Advanced Sequencing and Theming', null),
  ('300HR', 9, 'Authenticity, Authority, and Humility: Finding Your Advanced Teaching Voice', null),
  ('300HR', 10, 'Elective Pathways', null),
  ('300HR', 11, 'Advanced Professional Practice', null),
  ('300HR', 12, 'Practicum Integration and Assessment', null)
on conflict (program, number) do nothing;
