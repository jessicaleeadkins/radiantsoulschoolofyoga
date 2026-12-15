-- Role management: which sections of the app each role sees, and custom roles.
-- Built-in roles follow the account (Free, Member, Trainee, Alumni, Teacher, Admin). A custom role,
-- when someone has one, decides their sections instead. What they can open inside a section
-- (the full library, a training's lessons) still follows their account.

create table public.access_roles (
  key text primary key default ('c_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  name text not null check (length(trim(name)) between 1 and 40),
  built_in boolean not null default false,
  sort int not null default 100,
  created_at timestamptz not null default now()
);
insert into public.access_roles (key, name, built_in, sort) values
  ('free', 'Free', true, 1), ('member', 'Member', true, 2), ('trainee', 'Trainee', true, 3),
  ('alumni', 'Alumni', true, 4), ('teacher', 'Teacher', true, 5), ('admin', 'Admin', true, 6);

create or replace function public.keep_built_in_roles()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if old.built_in then raise exception 'Built-in roles can''t be deleted.'; end if;
  return old;
end;
$$;
create trigger access_roles_keep_built_in before delete on public.access_roles
  for each row execute function public.keep_built_in_roles();

-- A row means the role sees that section.
create table public.section_access (
  role_key text not null references public.access_roles on delete cascade,
  section text not null check (section in ('training', 'hours', 'classes', 'library', 'community', 'teach_review', 'teach_curriculum', 'teach_classes')),
  primary key (role_key, section)
);
insert into public.section_access (role_key, section) values
  ('free', 'classes'), ('free', 'library'), ('free', 'community'),
  ('member', 'classes'), ('member', 'library'), ('member', 'community'),
  ('trainee', 'training'), ('trainee', 'hours'), ('trainee', 'classes'), ('trainee', 'library'), ('trainee', 'community'),
  ('alumni', 'training'), ('alumni', 'hours'), ('alumni', 'classes'), ('alumni', 'library'), ('alumni', 'community'),
  ('teacher', 'training'), ('teacher', 'hours'), ('teacher', 'classes'), ('teacher', 'library'), ('teacher', 'community'),
  ('teacher', 'teach_review'), ('teacher', 'teach_curriculum'), ('teacher', 'teach_classes');

alter table public.profiles add column custom_role text references public.access_roles on delete set null;

alter table public.access_roles enable row level security;
create policy "access roles: signed-in read" on public.access_roles for select to authenticated using (true);
create policy "access roles: admins change" on public.access_roles for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()) and not built_in);
create policy "active accounts only" on public.access_roles as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

alter table public.section_access enable row level security;
create policy "section access: signed-in read" on public.section_access for select to authenticated using (true);
create policy "section access: admins change" on public.section_access for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "active accounts only" on public.section_access as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

-- The sections the signed-in person sees. Admins always see everything.
create or replace function public.my_sections()
returns text[] language sql stable security definer set search_path = ''
as $$
  select case
    when p.role = 'admin' then array['classes', 'community', 'hours', 'library', 'teach_classes', 'teach_curriculum', 'teach_review', 'training']
    else coalesce(
      (select array_agg(a.section order by a.section) from public.section_access a
        where a.role_key = coalesce(p.custom_role, case when p.role = 'teacher' then 'teacher' else p.level::text end)),
      '{}')
  end
  from public.profiles p where p.id = (select auth.uid());
$$;
revoke all on function public.my_sections() from anon, public;
grant execute on function public.my_sections() to authenticated;

-- Only admins give someone a custom role.
create or replace function public.guard_profile_columns()
returns trigger
language plpgsql
set search_path = ''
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
