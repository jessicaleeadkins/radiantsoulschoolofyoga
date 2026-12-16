-- The content bank: write a lecture, reading or assignment once and place it in any module of either training.
-- Each placement is an ordinary lesson or assignment row linked by bank_id, so students' progress, answers,
-- review and hours work as before. What students read (title, link, text, prompt, word limits, quiz) stays
-- the same everywhere: editing the bank item or any placement updates them all. Each placement keeps its own
-- module, order, due date, track, hours category, credit and whether it is showing.

create schema if not exists private;

create table public.content_bank (
  id uuid primary key default gen_random_uuid(),
  item_type text not null check (item_type in ('lesson', 'assignment')),
  title text not null check (length(trim(title)) > 0),
  lesson_kind public.lesson_kind,
  assignment_kind public.assignment_kind,
  url text,
  body text,
  summary text,
  instructions text not null default '',
  min_words int check (min_words is null or min_words > 0),
  max_words int check (max_words is null or max_words > 0),
  -- The credit new placements start with; each placement can change its own.
  credit_minutes int not null default 0 check (credit_minutes between 0 and 600),
  content_note text,
  -- A lecture's quiz, answer keys included: [{prompt, options[], correct, explanation}]. Teachers only.
  quiz jsonb not null default '[]'::jsonb check (jsonb_typeof(quiz) = 'array'),
  created_by uuid references public.profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (item_type = 'lesson' and lesson_kind is not null and assignment_kind is null and (lesson_kind = 'reading' or url is not null))
    or (item_type = 'assignment' and assignment_kind is not null and lesson_kind is null)
  )
);
create index content_bank_created_by_idx on public.content_bank (created_by);

alter table public.lessons add column bank_id uuid references public.content_bank on delete set null;
alter table public.assignments add column bank_id uuid references public.content_bank on delete set null;
create index lessons_bank_id_idx on public.lessons (bank_id);
create index assignments_bank_id_idx on public.assignments (bank_id);

alter table public.content_bank enable row level security;
create policy "content bank: teachers only" on public.content_bank
  for all to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "active accounts only" on public.content_bank as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

-- Essays default to a 3,000-word cap, the same as assignments.
create or replace function private.bank_default_max_words()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.assignment_kind = 'essay' and new.max_words is null then new.max_words := 3000; end if;
  return new;
end;
$$;
create trigger content_bank_default_max_words before insert or update of assignment_kind, max_words on public.content_bank
  for each row execute function private.bank_default_max_words();

-- Bank item changed: copy what students read to every placement.
create or replace function private.bank_to_placements()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.item_type = 'lesson' then
    update public.lessons l
       set title = new.title, kind = new.lesson_kind, url = new.url, body = new.body,
           summary = new.summary, content_note = new.content_note
     where l.bank_id = new.id
       and (l.title, l.kind, l.url, l.body, l.summary, l.content_note)
           is distinct from (new.title, new.lesson_kind, new.url, new.body, new.summary, new.content_note);
  else
    update public.assignments a
       set title = new.title, kind = new.assignment_kind, instructions = new.instructions,
           min_words = new.min_words, max_words = new.max_words, content_note = new.content_note
     where a.bank_id = new.id
       and (a.title, a.kind, a.instructions, a.min_words, a.max_words, a.content_note)
           is distinct from (new.title, new.assignment_kind, new.instructions, new.min_words, new.max_words, new.content_note);
  end if;
  return null;
end;
$$;
create trigger content_bank_to_placements after update on public.content_bank
  for each row execute function private.bank_to_placements();

-- A placement edited in its module: the change goes to the bank, which passes it to the other placements.
-- Updates made by the bank's own trigger (nested) are not sent back.
create or replace function private.lesson_to_bank()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.bank_id is null or pg_trigger_depth() > 1 then return null; end if;
  if (new.title, new.kind, new.url, new.body, new.summary, new.content_note)
     is distinct from (old.title, old.kind, old.url, old.body, old.summary, old.content_note) then
    update public.content_bank
       set title = new.title, lesson_kind = new.kind, url = new.url, body = new.body,
           summary = new.summary, content_note = new.content_note, updated_at = now()
     where id = new.bank_id;
  end if;
  return null;
end;
$$;
create trigger lessons_to_bank after update on public.lessons
  for each row execute function private.lesson_to_bank();

create or replace function private.assignment_to_bank()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.bank_id is null or pg_trigger_depth() > 1 then return null; end if;
  if (new.title, new.kind, new.instructions, new.min_words, new.max_words, new.content_note)
     is distinct from (old.title, old.kind, old.instructions, old.min_words, old.max_words, old.content_note) then
    update public.content_bank
       set title = new.title, assignment_kind = new.kind, instructions = new.instructions,
           min_words = new.min_words, max_words = new.max_words, content_note = new.content_note, updated_at = now()
     where id = new.bank_id;
  end if;
  return null;
end;
$$;
create trigger assignments_to_bank after update on public.assignments
  for each row execute function private.assignment_to_bank();

revoke all on function private.bank_default_max_words() from public, anon, authenticated;
revoke all on function private.bank_to_placements() from public, anon, authenticated;
revoke all on function private.lesson_to_bank() from public, anon, authenticated;
revoke all on function private.assignment_to_bank() from public, anon, authenticated;

-- Copy a bank lecture's quiz into every lesson placed from it. Runs with the teacher's own permissions.
create or replace function public.sync_bank_quiz(p_bank uuid)
returns void language plpgsql security invoker set search_path = ''
as $$
declare
  v_quiz jsonb;
  v_lesson uuid;
  v_q jsonb;
  v_n int;
  v_id uuid;
begin
  if not (select public.is_staff()) then
    raise exception 'Only teachers can change quizzes.' using errcode = '42501';
  end if;
  select quiz into v_quiz from public.content_bank where id = p_bank;
  if v_quiz is null then return; end if;
  for v_lesson in select id from public.lessons where bank_id = p_bank loop
    delete from public.lesson_quiz_questions where lesson_id = v_lesson;
    for v_q, v_n in select e, o from jsonb_array_elements(v_quiz) with ordinality as t(e, o) loop
      v_id := gen_random_uuid();
      insert into public.lesson_quiz_questions (id, lesson_id, prompt, options, sort)
      values (v_id, v_lesson, v_q->>'prompt', array(select jsonb_array_elements_text(v_q->'options')), v_n);
      insert into public.lesson_quiz_keys (question_id, correct_index, explanation)
      values (v_id, (v_q->>'correct')::int, nullif(v_q->>'explanation', ''));
    end loop;
  end loop;
end;
$$;
revoke all on function public.sync_bank_quiz(uuid) from public, anon;
grant execute on function public.sync_bank_quiz(uuid) to authenticated;

-- Everything already in the modules goes into the bank, one bank item per lesson or assignment,
-- linked to where it is now. Extra work for one student stays out: it isn't meant to be reused.
do $$
declare
  r record;
  v_bank uuid;
begin
  for r in select * from public.lessons where only_for is null and bank_id is null loop
    insert into public.content_bank (item_type, title, lesson_kind, url, body, summary, content_note, quiz, created_by, created_at)
    values (
      'lesson', r.title, r.kind, r.url, r.body, r.summary, r.content_note,
      coalesce((
        select jsonb_agg(jsonb_build_object('prompt', q.prompt, 'options', to_jsonb(q.options),
                                            'correct', k.correct_index, 'explanation', k.explanation) order by q.sort)
        from public.lesson_quiz_questions q join public.lesson_quiz_keys k on k.question_id = q.id
        where q.lesson_id = r.id
      ), '[]'::jsonb),
      r.created_by, r.created_at
    ) returning id into v_bank;
    update public.lessons set bank_id = v_bank where id = r.id;
  end loop;

  for r in select * from public.assignments where only_for is null and bank_id is null loop
    insert into public.content_bank (item_type, title, assignment_kind, instructions, min_words, max_words, credit_minutes, content_note, created_by, created_at)
    values ('assignment', r.title, r.kind, r.instructions, r.min_words, r.max_words, r.credit_minutes, r.content_note, null, r.created_at)
    returning id into v_bank;
    update public.assignments set bank_id = v_bank where id = r.id;
  end loop;
end;
$$;
