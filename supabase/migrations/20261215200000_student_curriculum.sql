-- One student's own curriculum: their own module dates, their elective track, and extra items just for them.

-- A module opens on a different date for one student (or, with no date, stays closed for them).
create table public.student_module_dates (
  user_id uuid not null references public.profiles on delete cascade,
  module_id uuid not null references public.modules on delete cascade,
  opens_on date,
  primary key (user_id, module_id)
);
alter table public.student_module_dates enable row level security;
create policy "student dates: staff and the student read" on public.student_module_dates
  for select to authenticated using ((select public.is_staff()) or user_id = (select auth.uid()));
create policy "student dates: staff insert" on public.student_module_dates
  for insert to authenticated with check ((select public.is_staff()));
create policy "student dates: staff update" on public.student_module_dates
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "student dates: staff delete" on public.student_module_dates
  for delete to authenticated using ((select public.is_staff()));
create policy "active accounts only" on public.student_module_dates as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

-- Items can belong to a track (an elective pathway) or to one student.
alter table public.lessons add column track text check (track is null or length(track) between 1 and 60);
alter table public.lessons add column only_for uuid references public.profiles on delete cascade;
alter table public.assignments add column track text check (track is null or length(track) between 1 and 60);
alter table public.assignments add column only_for uuid references public.profiles on delete cascade;

-- Elective tracks belong to the 300HR program only.
create or replace function public.check_track_program()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.track is not null and (select program from public.modules where id = new.module_id) <> '300HR' then
    raise exception 'Elective tracks are only for the 300HR program.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger lessons_track_program before insert or update of track, module_id on public.lessons
  for each row execute function public.check_track_program();
create trigger assignments_track_program before insert or update of track, module_id on public.assignments
  for each row execute function public.check_track_program();

-- The track a student follows in a module. With none chosen, they see every track.
create table public.track_choices (
  user_id uuid not null references public.profiles on delete cascade,
  module_id uuid not null references public.modules on delete cascade,
  track text not null check (length(track) between 1 and 60),
  primary key (user_id, module_id)
);
alter table public.track_choices enable row level security;
create policy "track choices: staff and the student read" on public.track_choices
  for select to authenticated using ((select public.is_staff()) or user_id = (select auth.uid()));
create policy "track choices: staff insert" on public.track_choices
  for insert to authenticated with check ((select public.is_staff()));
create policy "track choices: staff update" on public.track_choices
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "track choices: staff delete" on public.track_choices
  for delete to authenticated using ((select public.is_staff()));
create policy "active accounts only" on public.track_choices as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

-- Whether an item of a module is meant for the signed-in student.
create or replace function public.item_for_me(p_module uuid, p_track text, p_only_for uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select (p_only_for is null or p_only_for = (select auth.uid()))
    and (p_track is null or not exists (
      select 1 from public.track_choices c
      where c.user_id = (select auth.uid()) and c.module_id = p_module and c.track <> p_track
    ));
$$;
revoke execute on function public.item_for_me(uuid, text, uuid) from public, anon;
grant execute on function public.item_for_me(uuid, text, uuid) to authenticated;

drop policy "lessons: read when open" on public.lessons;
create policy "lessons: read when open" on public.lessons
  for select to authenticated using (
    (select public.is_staff())
    or (published and public.module_is_open(module_id) and public.item_for_me(module_id, track, only_for))
  );
drop policy "assignments: read when open" on public.assignments;
create policy "assignments: read when open" on public.assignments
  for select to authenticated using (
    (select public.is_staff())
    or (published and public.module_is_open(module_id) and public.item_for_me(module_id, track, only_for))
  );

-- A student's own date for a module comes before their cohort's.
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
      when pr.level = 'trainee' and pr.cohort_id is not null then
        (select d.opens_on from public.cohort_module_dates d where d.module_id = m.id and d.cohort_id = pr.cohort_id)
      when pr.level = 'trainee' then m.opens_on
    end
  from public.profiles pr cross join public.modules m
  where pr.id = p_user and (p_user = (select auth.uid()) or public.is_staff());
$$;
