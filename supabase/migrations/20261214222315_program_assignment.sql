-- Program assignment: staff set each student's program; a log always belongs to that program.

-- 1. Email on profiles, so staff can tell people apart (sign-in by link means most have no name yet).
alter table public.profiles add column email text;
update public.profiles p set email = lower(u.email) from auth.users u where u.id = p.id;
create index profiles_email_idx on public.profiles (email);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, level, role)
  values (new.id, lower(new.email), new.raw_user_meta_data ->> 'full_name', 'free', 'student');
  return new;
end;
$$;

create or replace function public.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = lower(new.email) where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.sync_profile_email();

-- 2. Students may not change their email, level, role, program, cohort or modules_paused.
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
      or new.email is distinct from old.email
      or new.id is distinct from old.id then
      raise exception 'only staff can change level, role, program, cohort or modules_paused'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- 3. A log takes its program from the student's profile, never from the request,
--    and neither its program nor its owner can change afterwards.
create or replace function public.practice_log_program()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  assigned public.program_code;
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

create trigger practice_logs_program
  before insert or update on public.practice_logs
  for each row execute function public.practice_log_program();

revoke all on function public.sync_profile_email() from anon, authenticated, public;
revoke all on function public.practice_log_program() from anon, authenticated, public;
