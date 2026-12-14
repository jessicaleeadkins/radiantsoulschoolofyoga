-- Foundation schema: profiles, cohorts, YA categories, session blocks, attendance, practice logs.
-- Every table has row-level security. Staff = role teacher or admin.

-- Enums ---------------------------------------------------------------------
create type public.account_level as enum ('free', 'member', 'trainee', 'alumni');
create type public.user_role as enum ('student', 'teacher', 'admin');
create type public.program_code as enum ('200HR', '300HR');
create type public.block_type as enum ('together', 'breakout', 'asana_lab');
create type public.log_kind as enum ('class', 'meditation', 'self_practice', 'teaching');
create type public.log_status as enum ('pending', 'approved', 'rejected');

-- Tables --------------------------------------------------------------------
create table public.cohorts (
  id uuid primary key default gen_random_uuid(),
  program public.program_code not null,
  name text not null,
  starts_on date,
  ends_on date
);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  level public.account_level not null default 'free',
  role public.user_role not null default 'student',
  program public.program_code null,
  cohort_id uuid null references public.cohorts,
  modules_paused boolean not null default false,
  created_at timestamptz default now()
);
create index profiles_cohort_id_idx on public.profiles (cohort_id);

create table public.ya_categories (
  id uuid primary key default gen_random_uuid(),
  program public.program_code not null,
  name text not null,
  min_minutes int not null check (min_minutes >= 0),
  sort int not null
);

create table public.session_blocks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  held_on date not null,
  minutes int not null check (minutes > 0),
  block_type public.block_type not null
);

create table public.block_categories (
  id uuid primary key default gen_random_uuid(),
  block_id uuid not null references public.session_blocks on delete cascade,
  program public.program_code not null,
  category_id uuid not null references public.ya_categories on delete restrict,
  unique (block_id, program)
);
create index block_categories_category_id_idx on public.block_categories (category_id);

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  block_id uuid not null references public.session_blocks on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  unique (block_id, user_id)
);
create index attendance_user_id_idx on public.attendance (user_id);

create table public.practice_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles,
  program public.program_code not null,
  kind public.log_kind not null,
  minutes int not null check (minutes between 1 and 600),
  logged_on date not null,
  note text,
  contact boolean not null default false,
  category_id uuid references public.ya_categories on delete restrict,
  status public.log_status not null default 'pending',
  reviewed_by uuid null references public.profiles,
  request_id uuid not null unique,
  created_at timestamptz not null default now()
);
create index practice_logs_user_id_idx on public.practice_logs (user_id);
create index practice_logs_category_id_idx on public.practice_logs (category_id);
create index practice_logs_reviewed_by_idx on public.practice_logs (reviewed_by);
create index practice_logs_pending_idx on public.practice_logs (status) where status = 'pending';

-- Helpers -------------------------------------------------------------------
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('teacher', 'admin')
  );
$$;

-- New sign-up -> free student profile
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, level, role)
  values (new.id, new.raw_user_meta_data ->> 'full_name', 'free', 'student');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Students may edit their own name only; level, role, program, cohort and
-- modules_paused are changed by staff or by the server (service role).
create or replace function public.guard_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not public.is_staff() then
    if new.level is distinct from old.level
      or new.role is distinct from old.role
      or new.program is distinct from old.program
      or new.cohort_id is distinct from old.cohort_id
      or new.modules_paused is distinct from old.modules_paused
      or new.id is distinct from old.id then
      raise exception 'only staff can change level, role, program, cohort or modules_paused'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_columns
  before update on public.profiles
  for each row execute function public.guard_profile_columns();

-- Row-level security --------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.cohorts enable row level security;
alter table public.ya_categories enable row level security;
alter table public.session_blocks enable row level security;
alter table public.block_categories enable row level security;
alter table public.attendance enable row level security;
alter table public.practice_logs enable row level security;

-- profiles
create policy "profiles: read own or staff" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff()));
create policy "profiles: update own or staff" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) or (select public.is_staff()))
  with check (id = (select auth.uid()) or (select public.is_staff()));

-- reference tables: everyone signed in reads, staff write
create policy "cohorts: signed-in read" on public.cohorts
  for select to authenticated using (true);
create policy "cohorts: staff insert" on public.cohorts
  for insert to authenticated with check ((select public.is_staff()));
create policy "cohorts: staff update" on public.cohorts
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

create policy "ya_categories: signed-in read" on public.ya_categories
  for select to authenticated using (true);
create policy "ya_categories: staff insert" on public.ya_categories
  for insert to authenticated with check ((select public.is_staff()));
create policy "ya_categories: staff update" on public.ya_categories
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

create policy "session_blocks: signed-in read" on public.session_blocks
  for select to authenticated using (true);
create policy "session_blocks: staff insert" on public.session_blocks
  for insert to authenticated with check ((select public.is_staff()));
create policy "session_blocks: staff update" on public.session_blocks
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

create policy "block_categories: signed-in read" on public.block_categories
  for select to authenticated using (true);
create policy "block_categories: staff insert" on public.block_categories
  for insert to authenticated with check ((select public.is_staff()));
create policy "block_categories: staff update" on public.block_categories
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "block_categories: staff delete" on public.block_categories
  for delete to authenticated using ((select public.is_staff()));

-- attendance: students read their own; staff take and correct attendance
create policy "attendance: read own or staff" on public.attendance
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "attendance: staff insert" on public.attendance
  for insert to authenticated with check ((select public.is_staff()));
create policy "attendance: staff delete" on public.attendance
  for delete to authenticated using ((select public.is_staff()));

-- practice_logs: students read and add their own pending logs; staff read and review all.
-- No one deletes a log (nothing a person made is deleted).
create policy "practice_logs: read own or staff" on public.practice_logs
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "practice_logs: student inserts own pending" on public.practice_logs
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and reviewed_by is null
    and contact = false
  );
create policy "practice_logs: staff update" on public.practice_logs
  for update to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

-- The anon role has no policies, so it sees nothing.
revoke all on function public.is_staff() from anon;
revoke all on function public.handle_new_user() from anon, authenticated, public;
revoke all on function public.guard_profile_columns() from anon, authenticated, public;
