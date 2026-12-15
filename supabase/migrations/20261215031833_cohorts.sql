-- Cohorts: one curriculum per program, each cohort with its own module open dates.
-- Once a module opens for a cohort it stays open; graduates keep every module of their program.

create table public.cohort_module_dates (
  cohort_id uuid not null references public.cohorts on delete cascade,
  module_id uuid not null references public.modules on delete cascade,
  opens_on date not null,
  primary key (cohort_id, module_id)
);
create index cohort_module_dates_module_idx on public.cohort_module_dates (module_id);

create or replace function public.check_cohort_module_program()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if (select program from public.cohorts where id = new.cohort_id)
     is distinct from (select program from public.modules where id = new.module_id) then
    raise exception 'That module belongs to another program.' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger cohort_module_dates_program before insert or update on public.cohort_module_dates
  for each row execute function public.check_cohort_module_program();

alter table public.cohort_module_dates enable row level security;
create policy "cohort dates: staff and the cohort read" on public.cohort_module_dates
  for select to authenticated using (
    (select public.is_staff())
    or cohort_id = (select cohort_id from public.profiles where id = (select auth.uid()))
  );
create policy "cohort dates: staff insert" on public.cohort_module_dates
  for insert to authenticated with check ((select public.is_staff()));
create policy "cohort dates: staff update" on public.cohort_module_dates
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "cohort dates: staff delete" on public.cohort_module_dates
  for delete to authenticated using ((select public.is_staff()));

create policy "cohorts: staff delete" on public.cohorts
  for delete to authenticated using ((select public.is_staff()));
create policy "modules: staff delete" on public.modules
  for delete to authenticated using ((select public.is_staff()));

-- When each module opens for one person (null: not scheduled for them).
-- Teachers: the earliest cohort date. Graduates: always open. Trainees: their cohort's date,
-- or the program's own date while they aren't in a cohort.
create or replace function public.module_dates_for(p_user uuid)
returns table (module_id uuid, opens_on date)
language sql stable security definer set search_path = ''
as $$
  select m.id,
    case
      when pr.role in ('teacher', 'admin') then
        coalesce((select min(d.opens_on) from public.cohort_module_dates d where d.module_id = m.id), m.opens_on)
      when pr.program is distinct from m.program then null
      when pr.level = 'alumni' then date '2000-01-01'
      when pr.level = 'trainee' and pr.cohort_id is not null then
        (select d.opens_on from public.cohort_module_dates d where d.module_id = m.id and d.cohort_id = pr.cohort_id)
      when pr.level = 'trainee' then m.opens_on
    end
  from public.profiles pr cross join public.modules m
  where pr.id = p_user and (p_user = (select auth.uid()) or public.is_staff());
$$;

create or replace function public.module_is_open(p_module uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.module_dates_for((select auth.uid())) d
    where d.module_id = p_module and d.opens_on <= public.school_today()
  );
$$;

revoke execute on function public.module_dates_for(uuid) from public, anon;
revoke execute on function public.module_is_open(uuid) from public, anon;
grant execute on function public.module_dates_for(uuid) to authenticated;
grant execute on function public.module_is_open(uuid) to authenticated;

drop policy "lessons: read when open" on public.lessons;
create policy "lessons: read when open" on public.lessons
  for select to authenticated using ((select public.is_staff()) or (published and public.module_is_open(module_id)));
drop policy "assignments: read when open" on public.assignments;
create policy "assignments: read when open" on public.assignments
  for select to authenticated using ((select public.is_staff()) or (published and public.module_is_open(module_id)));

create or replace function public.submit_quiz(p_lesson uuid, p_answers int[])
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  total int;
  score int := 0;
  wrong jsonb := '[]'::jsonb;
  q record;
  i int := 0;
  passed boolean;
begin
  if me is null then
    raise exception 'Please sign in again.' using errcode = '42501';
  end if;
  -- The same rule as reading the lesson: staff, or a student once the module is open for them.
  if not exists (
    select 1 from public.lessons l
    where l.id = p_lesson and (public.is_staff() or (l.published and public.module_is_open(l.module_id)))
  ) then
    raise exception 'This quiz is not open to you.' using errcode = '42501';
  end if;

  select count(*) into total from public.lesson_quiz_questions where lesson_id = p_lesson;
  if total = 0 then
    raise exception 'This lesson has no quiz.' using errcode = '22023';
  end if;

  for q in
    select qq.id, k.correct_index
    from public.lesson_quiz_questions qq join public.lesson_quiz_keys k on k.question_id = qq.id
    where qq.lesson_id = p_lesson
    order by qq.sort, qq.id
  loop
    i := i + 1;
    if p_answers is not null and array_length(p_answers, 1) >= i and p_answers[i] = q.correct_index then
      score := score + 1;
    else
      wrong := wrong || to_jsonb(q.id::text);
    end if;
  end loop;

  passed := score * 100 >= total * 80;
  insert into public.quiz_attempts (user_id, lesson_id, score, total, passed) values (me, p_lesson, score, total, passed);
  if passed then
    insert into public.lesson_progress (user_id, lesson_id) values (me, p_lesson) on conflict do nothing;
  end if;
  return jsonb_build_object('score', score, 'total', total, 'passed', passed, 'wrong', wrong);
end;
$$;

-- Tab numbers: a module opening counts when it opens for you.
create or replace function public.my_badges()
returns jsonb language plpgsql stable security invoker set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  joined timestamptz;
  s public.notification_settings;
  seen_t timestamptz;
  seen_l timestamptz;
  seen_c timestamptz;
  t int := 0;
  l int := 0;
  c int := 0;
begin
  if me is null then return '{}'::jsonb; end if;
  select coalesce(p.created_at, now()) into joined from public.profiles p where p.id = me;
  select * into s from public.notification_settings where user_id = me;
  select coalesce(max(seen_at) filter (where area = 'training'), joined),
         coalesce(max(seen_at) filter (where area = 'library'), joined),
         coalesce(max(seen_at) filter (where area = 'community'), joined)
    into seen_t, seen_l, seen_c
    from public.seen_marks where user_id = me;
  seen_t := coalesce(seen_t, joined);
  seen_l := coalesce(seen_l, joined);
  seen_c := coalesce(seen_c, joined);

  if coalesce(s.training, true) then
    select count(*) into t from public.module_dates_for(me) d join public.profiles p on p.id = me
      where p.level = 'trainee' and d.opens_on is not null
        and d.opens_on <= public.school_today()
        and (d.opens_on::timestamp at time zone 'America/New_York') > seen_t;
    t := t + (select count(*) from public.submissions
      where user_id = me and status in ('passed', 'needs_revision') and reviewed_at > seen_t);
  end if;
  if coalesce(s.library, true) then
    select count(*) into l from public.library_classes where published and created_at > seen_l;
  end if;
  if coalesce(s.community, true) then
    select count(*) into c from public.announcements
      where published and created_at > seen_c and created_by is distinct from me;
    c := c + (select count(*) from public.forum_replies r join public.forum_posts p on p.id = r.post_id
      where p.author_id = me and r.author_id <> me and r.created_at > seen_c);
  end if;
  return jsonb_build_object('training', t, 'library', l, 'community', c);
end;
$$;

-- Existing cohorts take over the program's current dates.
insert into public.cohort_module_dates (cohort_id, module_id, opens_on)
select c.id, m.id, m.opens_on from public.cohorts c join public.modules m on m.program = c.program
where m.opens_on is not null
on conflict do nothing;
