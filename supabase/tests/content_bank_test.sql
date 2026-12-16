-- pgTAP tests for the content bank: write once, place in many modules, edits reach every placement.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(13);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000002a1', 'ana@example.com'),   -- 200HR trainee
  ('00000000-0000-0000-0000-0000000002c1', 'tess@example.com');  -- teacher
update public.profiles set level = 'trainee', program = '200HR' where id = '00000000-0000-0000-0000-0000000002a1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000002c1';
update public.modules set opens_on = '2026-01-01';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000002c1","role":"authenticated"}';

-- One reflection, placed in a 200-hour and a 300-hour module, each with its own hours category.
insert into public.content_bank (id, item_type, title, assignment_kind, instructions)
values ('00000000-0000-0000-0000-00000000b001', 'assignment', 'Svadhyaya reflection', 'reading', 'Write about self-study.');
insert into public.assignments (id, module_id, bank_id, title, kind, instructions, category_id, credit_minutes) values
  ('00000000-0000-0000-0000-00000000b101', (select id from public.modules where program = '200HR' and number = 1), '00000000-0000-0000-0000-00000000b001',
   'Svadhyaya reflection', 'reading', 'Write about self-study.', (select id from public.ya_categories where program = '200HR' order by sort limit 1), 60),
  ('00000000-0000-0000-0000-00000000b102', (select id from public.modules where program = '300HR' and number = 2), '00000000-0000-0000-0000-00000000b001',
   'Svadhyaya reflection', 'reading', 'Write about self-study.', (select id from public.ya_categories where program = '300HR' order by sort limit 1), 90);

update public.content_bank set instructions = 'Write about self-study and one habit.' where id = '00000000-0000-0000-0000-00000000b001';
select is((select count(*)::int from public.assignments where bank_id = '00000000-0000-0000-0000-00000000b001' and instructions = 'Write about self-study and one habit.'),
  2, 'editing the bank item updates every placement');
select is((select array_agg(credit_minutes order by credit_minutes) from public.assignments where bank_id = '00000000-0000-0000-0000-00000000b001'),
  array[60, 90], 'each placement keeps its own credit');

update public.assignments set title = 'Svadhyaya: self-study' where id = '00000000-0000-0000-0000-00000000b101';
select is((select title from public.content_bank where id = '00000000-0000-0000-0000-00000000b001'), 'Svadhyaya: self-study',
  'editing a placement in its module updates the bank');
select is((select title from public.assignments where id = '00000000-0000-0000-0000-00000000b102'), 'Svadhyaya: self-study',
  'and the other placements');

update public.assignments set due_on = '2027-02-01', published = false where id = '00000000-0000-0000-0000-00000000b102';
select is((select due_on::text from public.assignments where id = '00000000-0000-0000-0000-00000000b101'), null,
  'due dates and showing stay per module');

update public.assignments set bank_id = null where id = '00000000-0000-0000-0000-00000000b102';
update public.content_bank set title = 'Self-study' where id = '00000000-0000-0000-0000-00000000b001';
select is((select title from public.assignments where id = '00000000-0000-0000-0000-00000000b102'), 'Svadhyaya: self-study',
  'an unlinked placement keeps its own wording');

-- A lecture with a quiz, placed in two modules.
insert into public.content_bank (id, item_type, title, lesson_kind, url, quiz) values
  ('00000000-0000-0000-0000-00000000b002', 'lesson', 'The koshas', 'youtube', 'https://youtu.be/kosha',
   '[{"prompt":"How many koshas?","options":["Three","Five"],"correct":1,"explanation":"Five sheaths."}]');
insert into public.lessons (id, module_id, bank_id, title, kind, url) values
  ('00000000-0000-0000-0000-00000000b201', (select id from public.modules where program = '200HR' and number = 1), '00000000-0000-0000-0000-00000000b002', 'The koshas', 'youtube', 'https://youtu.be/kosha'),
  ('00000000-0000-0000-0000-00000000b202', (select id from public.modules where program = '200HR' and number = 3), '00000000-0000-0000-0000-00000000b002', 'The koshas', 'youtube', 'https://youtu.be/kosha');
select lives_ok($$ select public.sync_bank_quiz('00000000-0000-0000-0000-00000000b002') $$, 'teachers copy a bank quiz to its placements');
select is((select count(*)::int from public.lesson_quiz_questions q join public.lesson_quiz_keys k on k.question_id = q.id
           where q.lesson_id in ('00000000-0000-0000-0000-00000000b201', '00000000-0000-0000-0000-00000000b202') and k.correct_index = 1),
  2, 'every placement gets the question and its answer key');

select throws_ok($$ insert into public.content_bank (item_type, title, lesson_kind) values ('lesson', 'No link', 'youtube') $$,
  '23514', null, 'a video lecture needs its link, like a lesson');
select is((select max_words from public.content_bank where id = '00000000-0000-0000-0000-00000000b001'), null,
  'reading assignments have no word cap by default');

delete from public.content_bank where id = '00000000-0000-0000-0000-00000000b002';
select is((select count(*)::int from public.lessons where id in ('00000000-0000-0000-0000-00000000b201', '00000000-0000-0000-0000-00000000b202')),
  2, 'removing a bank item leaves its placements in their modules');

-- Students never see the bank (answer keys live in it) and can't run the quiz copy.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000002a1","role":"authenticated"}';
select is((select count(*)::int from public.content_bank), 0, 'students can''t read the content bank');
select throws_ok($$ select public.sync_bank_quiz('00000000-0000-0000-0000-00000000b001') $$, '42501', null, 'or copy quizzes');

select * from finish();
rollback;
