-- Learning paths: reading and essay assignments that credit YA hours when passed,
-- the class video library, and the 300HR categories from the 300HR manual.

-- Assignments: kind, word limits, YA credit, content note -------------------
create type public.assignment_kind as enum ('essay', 'reading');

alter table public.assignments
  add column kind public.assignment_kind not null default 'essay',
  add column min_words int check (min_words is null or min_words > 0),
  add column max_words int check (max_words is null or max_words > 0),
  add column credit_minutes int not null default 0 check (credit_minutes between 0 and 600),
  add column category_id uuid references public.ya_categories on delete restrict,
  add column content_note text;
create index assignments_category_id_idx on public.assignments (category_id);

create or replace function public.assignment_category_matches()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.category_id is not null and not exists (
    select 1 from public.modules m join public.ya_categories c on c.program = m.program
    where m.id = new.module_id and c.id = new.category_id
  ) then
    raise exception 'category belongs to a different program' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger assignments_category_program before insert or update on public.assignments
  for each row execute function public.assignment_category_matches();
revoke all on function public.assignment_category_matches() from anon, authenticated, public;

-- Hours a student has earned from passed assignments. Callable for yourself, or by staff for anyone.
create or replace function public.assignment_credits(p_user uuid)
returns table (program public.program_code, minutes int, category_id uuid)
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

-- Class video library (classes only; not tied to a training program) --------
create type public.library_access as enum ('free', 'members');

create or replace function public.has_membership()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and (level in ('member', 'trainee', 'alumni') or role in ('teacher', 'admin'))
  );
$$;
revoke execute on function public.has_membership() from public, anon;
grant execute on function public.has_membership() to authenticated;

create table public.library_classes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  url text not null,
  description text,
  duration_minutes int check (duration_minutes is null or duration_minutes between 1 and 300),
  style text,
  access public.library_access not null default 'members',
  published boolean not null default true,
  created_by uuid references public.profiles,
  created_at timestamptz not null default now()
);
create index library_classes_created_by_idx on public.library_classes (created_by);
create index library_classes_published_idx on public.library_classes (created_at desc) where published;

alter table public.library_classes enable row level security;
create policy "library: read what your level includes" on public.library_classes
  for select to authenticated using (
    (select public.is_staff())
    or (published and (access = 'free' or (select public.has_membership())))
  );
create policy "library: staff insert" on public.library_classes
  for insert to authenticated with check ((select public.is_staff()));
create policy "library: staff update" on public.library_classes
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

-- 300HR categories and minimums from the 300HR manual (RYS 300) -------------
update public.ya_categories set name = 'Techniques, Training & Practice', min_minutes = 66 * 60 where program = '300HR' and sort = 1;
update public.ya_categories set name = 'Teaching Methodology', min_minutes = 56 * 60 where program = '300HR' and sort = 2;
update public.ya_categories set name = 'Anatomy & Physiology', min_minutes = 54 * 60 where program = '300HR' and sort = 3;
update public.ya_categories set name = 'Yoga Philosophy, Lifestyle & Ethics', min_minutes = 70 * 60 where program = '300HR' and sort = 4;
update public.ya_categories set name = 'Professional Essentials', min_minutes = 54 * 60 where program = '300HR' and sort = 5;

-- Nothing is released until an admin sets a module's open date.
update public.modules set opens_on = null;
