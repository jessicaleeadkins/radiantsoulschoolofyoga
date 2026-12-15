-- pgTAP tests for lecture quizzes: hidden answers, server grading, passing marks the lecture done.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(11);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'ben@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com');
update public.profiles set level = 'trainee', program = '200HR' where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set level = 'trainee', program = '300HR' where id = '00000000-0000-0000-0000-0000000000b1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c1';
update public.modules set opens_on = '2026-01-01' where program = '200HR' and number = 1;

insert into public.lessons (id, module_id, title, kind, url, sort, summary) values
  ('00000000-0000-0000-0000-00000000d001', (select id from public.modules where program = '200HR' and number = 1),
   'Ethics', 'canva', 'https://www.canva.com/design/x/y/view', 1, 'Boundaries and consent.');
insert into public.lesson_quiz_questions (id, lesson_id, prompt, options, sort) values
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-00000000d001', 'Q1', array['a','b','c'], 1),
  ('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-00000000d001', 'Q2', array['a','b','c'], 2),
  ('00000000-0000-0000-0000-00000000e003', '00000000-0000-0000-0000-00000000d001', 'Q3', array['a','b','c'], 3),
  ('00000000-0000-0000-0000-00000000e004', '00000000-0000-0000-0000-00000000d001', 'Q4', array['a','b','c'], 4),
  ('00000000-0000-0000-0000-00000000e005', '00000000-0000-0000-0000-00000000d001', 'Q5', array['a','b','c'], 5);
insert into public.lesson_quiz_keys (question_id, correct_index, explanation) values
  ('00000000-0000-0000-0000-00000000e001', 0, 'because'), ('00000000-0000-0000-0000-00000000e002', 1, 'because'),
  ('00000000-0000-0000-0000-00000000e003', 2, 'because'), ('00000000-0000-0000-0000-00000000e004', 0, 'because'),
  ('00000000-0000-0000-0000-00000000e005', 1, 'because');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.lesson_quiz_questions), 5, 'a student sees the questions');
select is((select count(*)::int from public.lesson_quiz_keys), 0, 'but never the answers');
select throws_ok($$ insert into public.lesson_progress (user_id, lesson_id) values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000d001') $$,
  '42501', null, 'a quiz lecture cannot be marked done by hand');

select is((public.submit_quiz('00000000-0000-0000-0000-00000000d001', array[0,1,0,1,0]) ->> 'passed')::boolean, false, '2 of 5 does not pass');
select is((public.submit_quiz('00000000-0000-0000-0000-00000000d001', array[0,1,0,1,0]) -> 'wrong') ->> 0,
  '00000000-0000-0000-0000-00000000e003', 'the result says which questions to revisit');
select is((select count(*)::int from public.lesson_progress), 0, 'a failed attempt does not mark it done');
select is((public.submit_quiz('00000000-0000-0000-0000-00000000d001', array[0,1,2,0,0]) ->> 'passed')::boolean, true, '4 of 5 (80%) passes');
select is((select count(*)::int from public.lesson_progress where lesson_id = '00000000-0000-0000-0000-00000000d001'), 1, 'passing marks the lecture done');
select is((select count(*)::int from public.quiz_attempts), 3, 'a student sees their own attempts');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select throws_ok($$ select public.submit_quiz('00000000-0000-0000-0000-00000000d001', array[0,1,2,0,1]) $$,
  '42501', null, 'a student cannot take a quiz outside their program');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select is((select count(*)::int from public.lesson_quiz_keys), 5, 'teachers see the answers');
reset role;
select * from finish();
rollback;
