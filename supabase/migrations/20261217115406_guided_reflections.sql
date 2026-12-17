-- Guided reflections: an assignment with several prompts and an answer box for each.
-- Each prompt has its own word limits (50 to 2,000 by default; 2,000 is the most). Students' answers
-- are kept one per prompt, and the full reflection is also written to body so review lists, exports and
-- notices keep working. Teachers can leave a note under each answer as well as the overall note.

alter type public.assignment_kind add value if not exists 'guided';

-- [{id, text, min_words, max_words}], in the order students see them. Up to 20 prompts.
-- Checked with a JSON path so no function call is needed (the new kind can't be named until this commits,
-- so kind is compared as text).
alter table public.assignments add column prompts jsonb not null default '[]'::jsonb;
alter table public.content_bank add column prompts jsonb not null default '[]'::jsonb;

alter table public.assignments add constraint assignments_prompts_valid check (
  jsonb_typeof(prompts) = 'array'
  and jsonb_array_length(prompts) <= 20
  and (kind::text <> 'guided' or jsonb_array_length(prompts) > 0)
  and not jsonb_path_exists(prompts, '$[*] ? (
        !exists(@.id ? (@.type() == "string"))
     || !exists(@.text ? (@.type() == "string" && @ != ""))
     || !exists(@.min_words ? (@.type() == "number" && @ >= 1 && @ <= 2000))
     || !exists(@.max_words ? (@.type() == "number" && @ >= 1 && @ <= 2000))
     || @.min_words > @.max_words)')
);
alter table public.content_bank add constraint content_bank_prompts_valid check (
  jsonb_typeof(prompts) = 'array'
  and jsonb_array_length(prompts) <= 20
  and (coalesce(assignment_kind::text, '') <> 'guided' or jsonb_array_length(prompts) > 0)
  and not jsonb_path_exists(prompts, '$[*] ? (
        !exists(@.id ? (@.type() == "string"))
     || !exists(@.text ? (@.type() == "string" && @ != ""))
     || !exists(@.min_words ? (@.type() == "number" && @ >= 1 && @ <= 2000))
     || !exists(@.max_words ? (@.type() == "number" && @ >= 1 && @ <= 2000))
     || @.min_words > @.max_words)')
);

-- A guided reflection's answers: [{prompt_id, prompt, text}], the prompt wording kept as it was when sent.
-- Teachers' notes on single answers: {prompt_id: note}.
alter table public.submissions
  add column answers jsonb check (answers is null or jsonb_typeof(answers) = 'array'),
  add column answer_feedback jsonb check (answer_feedback is null or jsonb_typeof(answer_feedback) = 'object');

-- Students can't send teachers' notes with their work.
drop policy "submissions: student submits own" on public.submissions;
create policy "submissions: student submits own" on public.submissions
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and status = 'submitted' and feedback is null and answer_feedback is null and reviewed_by is null and reviewed_at is null
    and exists (select 1 from public.assignments a where a.id = assignment_id)
  );

-- Reviews change only the review fields: answers are content too.
create or replace function public.guard_submission_columns()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id
    or new.assignment_id is distinct from old.assignment_id
    or new.body is distinct from old.body
    or new.answers is distinct from old.answers
    or new.request_id is distinct from old.request_id then
    raise exception 'a submission''s content cannot change' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.guard_submission_columns() from anon, authenticated, public;

-- The content bank passes prompts on like the rest of what students read.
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
           min_words = new.min_words, max_words = new.max_words, content_note = new.content_note, prompts = new.prompts
     where a.bank_id = new.id
       and (a.title, a.kind, a.instructions, a.min_words, a.max_words, a.content_note, a.prompts)
           is distinct from (new.title, new.assignment_kind, new.instructions, new.min_words, new.max_words, new.content_note, new.prompts);
  end if;
  return null;
end;
$$;

create or replace function private.assignment_to_bank()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.bank_id is null or pg_trigger_depth() > 1 then return null; end if;
  if (new.title, new.kind, new.instructions, new.min_words, new.max_words, new.content_note, new.prompts)
     is distinct from (old.title, old.kind, old.instructions, old.min_words, old.max_words, old.content_note, old.prompts) then
    update public.content_bank
       set title = new.title, assignment_kind = new.kind, instructions = new.instructions,
           min_words = new.min_words, max_words = new.max_words, content_note = new.content_note,
           prompts = new.prompts, updated_at = now()
     where id = new.bank_id;
  end if;
  return null;
end;
$$;

revoke all on function private.bank_to_placements() from public, anon, authenticated;
revoke all on function private.assignment_to_bank() from public, anon, authenticated;
