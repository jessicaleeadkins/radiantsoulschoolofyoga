-- Lesson summaries and lecture quizzes. Students see questions but never answers; the server grades.
-- Passing (80% or more) marks the lecture done; a quiz lecture can't be marked done any other way.

alter table public.lessons add column summary text;

create table public.lesson_quiz_questions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons on delete cascade,
  prompt text not null check (length(trim(prompt)) > 0),
  options text[] not null check (array_length(options, 1) between 2 and 6),
  sort int not null default 0
);
create index lesson_quiz_questions_lesson_idx on public.lesson_quiz_questions (lesson_id, sort);

-- Answer keys live apart so a student's read of the questions can never include them.
create table public.lesson_quiz_keys (
  question_id uuid primary key references public.lesson_quiz_questions on delete cascade,
  correct_index int not null check (correct_index >= 0),
  explanation text
);

create table public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  lesson_id uuid not null references public.lessons on delete cascade,
  score int not null,
  total int not null,
  passed boolean not null,
  created_at timestamptz not null default now()
);
create index quiz_attempts_user_lesson_idx on public.quiz_attempts (user_id, lesson_id, created_at desc);
create index quiz_attempts_lesson_idx on public.quiz_attempts (lesson_id);

alter table public.lesson_quiz_questions enable row level security;
-- The lesson subquery runs under the reader's own rules, so questions follow their lesson.
create policy "quiz questions: read with the lesson" on public.lesson_quiz_questions
  for select to authenticated using (exists (select 1 from public.lessons l where l.id = lesson_id));
create policy "quiz questions: staff write" on public.lesson_quiz_questions
  for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

alter table public.lesson_quiz_keys enable row level security;
create policy "quiz keys: staff only" on public.lesson_quiz_keys
  for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));

alter table public.quiz_attempts enable row level security;
create policy "quiz attempts: read own or staff" on public.quiz_attempts
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));

-- A lecture with a quiz is done only when the quiz is passed.
drop policy "lesson_progress: mark own" on public.lesson_progress;
create policy "lesson_progress: mark own" on public.lesson_progress
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.lessons l where l.id = lesson_id)
    and not exists (select 1 from public.lesson_quiz_questions q where q.lesson_id = lesson_progress.lesson_id)
  );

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
  -- The same rule as reading the lesson: staff, or a student of the program once the module is open.
  if not exists (
    select 1 from public.lessons l join public.modules m on m.id = l.module_id
    where l.id = p_lesson and (
      public.is_staff()
      or (l.published and public.can_access_program(m.program) and m.opens_on is not null and m.opens_on <= public.school_today())
    )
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
revoke execute on function public.submit_quiz(uuid, int[]) from public, anon;
grant execute on function public.submit_quiz(uuid, int[]) to authenticated;
