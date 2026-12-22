-- Trainings become data. Until now a training was one of two fixed codes (200HR, 300HR). Now admins can
-- add trainings themselves (CE credit courses and more), each with its own pacing, hours, CE hours, price
-- and member discount. The two teacher trainings become the first two entries and keep their codes, so
-- everything already pointing at '200HR' or '300HR' keeps working.

create table public.trainings (
  code text primary key check (code ~ '^[A-Z0-9][A-Z0-9-]{1,23}$'),
  name text not null check (length(trim(name)) between 2 and 80),
  short_name text not null check (length(trim(short_name)) between 1 and 30),
  kind text not null default 'ce' check (kind in ('ytt', 'ce', 'course')),
  pacing text not null default 'self_paced' check (pacing in ('self_paced', 'cohort')),
  hours numeric(5, 1) check (hours is null or (hours > 0 and hours <= 1000)),
  ce_hours numeric(5, 1) check (ce_hours is null or (ce_hours > 0 and ce_hours <= 1000)),
  price_cents int check (price_cents is null or price_cents between 0 and 10000000),
  member_percent int check (member_percent is null or member_percent between 1 and 100),
  description text not null default '' check (length(description) <= 2000),
  open_for_signup boolean not null default false,
  archived_at timestamptz,
  sort int not null default 0,
  created_by uuid references public.profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index trainings_created_by_idx on public.trainings (created_by);

insert into public.trainings (code, name, short_name, kind, pacing, hours, description, open_for_signup, sort, created_by) values
  ('200HR', 'Radiance 200-hour', '200-hour', 'ytt', 'cohort', 200, 'Radiance 200-Hour Teacher Training.', true, 1, null),
  ('300HR', 'Embodiment 300-hour', '300-hour', 'ytt', 'cohort', 300, 'Embodiment 300-Hour Teacher Training.', true, 2, null);

alter table public.trainings enable row level security;
create policy "trainings: signed-in read" on public.trainings for select to authenticated using (true);
create policy "trainings: admins add" on public.trainings for insert to authenticated with check ((select public.is_admin()));
create policy "trainings: admins change" on public.trainings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "trainings: admins remove" on public.trainings for delete to authenticated using ((select public.is_admin()));
create policy "active accounts only" on public.trainings as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));
create policy "view as is read-only: insert" on public.trainings as restrictive for insert to authenticated with check (not (select public.view_only()));
create policy "view as is read-only: update" on public.trainings as restrictive for update to authenticated using (not (select public.view_only()));
create policy "view as is read-only: delete" on public.trainings as restrictive for delete to authenticated using (not (select public.view_only()));

-- A training's code never changes once made: everything points at it.
create or replace function private.trainings_keep_code()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.code is distinct from old.code then
    raise exception 'A training''s code can''t change.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger trainings_keep_code before update on public.trainings
  for each row execute function private.trainings_keep_code();

-- Program columns: from the fixed type to a code that points at a training. ---------------------------
-- Rules that read these columns are dropped and made again around the change.
drop policy "modules: program members read" on public.modules;
drop policy "recordings: read in your training" on public.lecture_recordings;
drop function public.can_access_program(public.program_code);
drop function public.assignment_credits(uuid);
drop trigger lecture_recordings_module_matches on public.lecture_recordings;

alter table public.block_categories alter column program type text using program::text;
alter table public.coach_challenges alter column program type text using program::text;
alter table public.cohorts alter column program type text using program::text;
alter table public.enrolments alter column program type text using program::text;
alter table public.lecture_recordings alter column program type text using program::text;
alter table public.modules alter column program type text using program::text;
alter table public.practice_logs alter column program type text using program::text;
alter table public.profiles alter column program type text using program::text;
alter table public.ya_categories alter column program type text using program::text;
drop type public.program_code;
create trigger lecture_recordings_module_matches before insert or update of module_id, program on public.lecture_recordings
  for each row execute function private.recording_module_matches();

alter table public.block_categories add constraint block_categories_program_fkey foreign key (program) references public.trainings (code);
alter table public.coach_challenges add constraint coach_challenges_program_fkey foreign key (program) references public.trainings (code);
alter table public.cohorts add constraint cohorts_program_fkey foreign key (program) references public.trainings (code);
alter table public.enrolments add constraint enrolments_program_fkey foreign key (program) references public.trainings (code);
alter table public.lecture_recordings add constraint lecture_recordings_program_fkey foreign key (program) references public.trainings (code);
alter table public.modules add constraint modules_program_fkey foreign key (program) references public.trainings (code);
alter table public.practice_logs add constraint practice_logs_program_fkey foreign key (program) references public.trainings (code);
alter table public.profiles add constraint profiles_program_fkey foreign key (program) references public.trainings (code);
alter table public.ya_categories add constraint ya_categories_program_fkey foreign key (program) references public.trainings (code);
create index if not exists coach_challenges_program_idx on public.coach_challenges (program);
create index if not exists cohorts_program_idx on public.cohorts (program);
create index if not exists practice_logs_program_idx on public.practice_logs (program);
create index if not exists profiles_program_idx on public.profiles (program);
create index if not exists ya_categories_program_idx on public.ya_categories (program);

alter table public.training_breaks drop constraint training_breaks_program_check;
alter table public.training_breaks add constraint training_breaks_program_fkey foreign key (program) references public.trainings (code);
create index if not exists training_breaks_program_idx on public.training_breaks (program);

-- A reading can be for any trainings; each one has to exist.
alter table public.readings drop constraint readings_programs_check;
alter table public.readings add constraint readings_programs_check check (cardinality(programs) >= 1);
create or replace function private.readings_programs_exist()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if exists (select 1 from unnest(new.programs) c where not exists (select 1 from public.trainings t where t.code = c)) then
    raise exception 'Pick trainings from the list.' using errcode = '23503';
  end if;
  return new;
end;
$$;
create trigger readings_programs_exist before insert or update of programs on public.readings
  for each row execute function private.readings_programs_exist();

create or replace function public.can_access_program(p text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and (role in ('teacher', 'admin') or (program = p and level in ('trainee', 'alumni')))
  );
$$;
revoke execute on function public.can_access_program(text) from public, anon;
grant execute on function public.can_access_program(text) to authenticated;

create policy "modules: program members read" on public.modules
  for select to authenticated using ((select public.can_access_program(program)));
create policy "recordings: read in your training" on public.lecture_recordings
  for select to authenticated using (
    (select public.is_staff())
    or (published and public.can_access_program(program) and (module_id is null or public.module_is_open(module_id)))
  );

create function public.assignment_credits(p_user uuid)
returns table (program text, minutes int, category_id uuid)
language sql stable security definer set search_path = ''
as $$
  select m.program, a.credit_minutes, a.category_id
  from public.assignments a
  join public.modules m on m.id = a.module_id
  where a.credit_minutes > 0
    and a.category_id is not null
    and (p_user = (select auth.uid()) or public.is_staff())
    and exists (
      select 1 from public.submissions s
      where s.assignment_id = a.id and s.user_id = p_user and s.status = 'passed'
    );
$$;
revoke execute on function public.assignment_credits(uuid) from public, anon;
grant execute on function public.assignment_credits(uuid) to authenticated;

-- Readings: staff see every training's; a 300-hour trainee also sees the 200-hour's; anyone else in a
-- training sees that training's.
create or replace function public.my_reading_programs()
returns text[] language sql stable security definer set search_path = ''
as $$
  select case
    when p.role in ('teacher', 'admin') then (select coalesce(array_agg(t.code), array[]::text[]) from public.trainings t)
    when p.level in ('trainee', 'alumni') and p.program = '300HR' then array['200HR', '300HR']
    when p.level in ('trainee', 'alumni') and p.program is not null then array[p.program]
    else array[]::text[]
  end
  from public.profiles p where p.id = (select auth.uid());
$$;

-- Pricing a sign-up: the two teacher trainings keep their tuition settings on the Payments page; any
-- other training uses its own price, with the members' discount or a running special if either is
-- bigger, and is paid in full.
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
    select 1 from public.memberships m where m.user_id = new.user_id and m.status in ('active', 'trialing', 'past_due')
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

-- A log takes its program from the student's profile (unchanged, now as a code).
create or replace function public.practice_log_program()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  assigned text;
begin
  if tg_op = 'INSERT' then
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

-- A self-paced training's modules are all open from the start (a teacher can still set one person's
-- dates); a training with a group keeps opening modules on the group's dates.
create or replace function public.module_dates_for(p_user uuid)
returns table (module_id uuid, opens_on date)
language sql stable security definer set search_path = ''
as $$
  select m.id,
    case
      when pr.role in ('teacher', 'admin') then
        coalesce((select min(d.opens_on) from public.cohort_module_dates d where d.module_id = m.id), m.opens_on)
      when pr.program is distinct from m.program then null
      when exists (select 1 from public.student_module_dates o where o.user_id = pr.id and o.module_id = m.id) then
        (select o.opens_on from public.student_module_dates o where o.user_id = pr.id and o.module_id = m.id)
      when pr.level = 'alumni' then date '2000-01-01'
      when pr.level = 'trainee' and exists (select 1 from public.trainings t where t.code = m.program and t.pacing = 'self_paced') then date '2000-01-01'
      when pr.level = 'trainee' and pr.cohort_id is not null then
        (select d.opens_on from public.cohort_module_dates d where d.module_id = m.id and d.cohort_id = pr.cohort_id)
      when pr.level = 'trainee' then m.opens_on
    end
  from public.profiles pr cross join public.modules m
  where pr.id = p_user and (p_user = (select auth.uid()) or public.is_staff());
$$;
