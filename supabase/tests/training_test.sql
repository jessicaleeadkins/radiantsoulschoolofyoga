-- pgTAP tests for training: modules, lessons, progress, assignments, submissions, roles.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(16);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),   -- 200HR trainee
  ('00000000-0000-0000-0000-0000000000a3', 'cy@example.com'),    -- 300HR trainee
  ('00000000-0000-0000-0000-0000000000f1', 'fay@example.com'),   -- free
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com'),  -- teacher
  ('00000000-0000-0000-0000-0000000000d1', 'jess@example.com');  -- admin
update public.profiles set level = 'trainee', program = '200HR' where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set level = 'trainee', program = '300HR' where id = '00000000-0000-0000-0000-0000000000a3';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c1';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000d1';
-- Module 1 of each program is open; module 2 is not scheduled.
update public.modules set opens_on = '2026-01-01' where number = 1;
update public.modules set opens_on = null where number <> 1;

insert into public.lessons (id, module_id, title, kind, url) values
  ('00000000-0000-0000-0000-00000000e001', (select id from public.modules where program = '200HR' and number = 1), 'Ethics', 'canva', 'https://www.canva.com/design/x/y/view'),
  ('00000000-0000-0000-0000-00000000e002', (select id from public.modules where program = '200HR' and number = 2), 'Anatomy 1', 'youtube', 'https://youtu.be/abc'),
  ('00000000-0000-0000-0000-00000000e003', (select id from public.modules where program = '300HR' and number = 1), 'Advanced philosophy', 'reading', null);
insert into public.assignments (id, module_id, title) values
  ('00000000-0000-0000-0000-00000000f001', (select id from public.modules where program = '200HR' and number = 1), 'Reflection essay');

set local role authenticated;

-- Ana, 200HR trainee
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

select is((select count(*)::int from public.modules), 5, 'a 200HR trainee sees the five 200HR modules only');
select results_eq($$ select title from public.lessons $$, $$ values ('Ethics') $$,
  'a trainee sees lessons of open modules in their program only');
select lives_ok($$ insert into public.lesson_progress (user_id, lesson_id) values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000e001') $$,
  'a trainee can mark an open lesson done');
select throws_ok($$ insert into public.lesson_progress (user_id, lesson_id) values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000e002') $$,
  '42501', null, 'a trainee cannot mark a lesson in a module that has not opened');
select throws_ok($$ insert into public.submissions (assignment_id, user_id, body, status, request_id) values ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a1', 'Done', 'passed', gen_random_uuid()) $$,
  '42501', null, 'a student cannot submit work already marked passed');
select lives_ok($$ insert into public.submissions (id, assignment_id, user_id, body, request_id) values ('00000000-0000-0000-0000-00000000b001', '00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a1', 'My essay', gen_random_uuid()) $$,
  'a student can submit an assignment');
update public.submissions set status = 'passed' where id = '00000000-0000-0000-0000-00000000b001';
select is((select status::text from public.submissions where id = '00000000-0000-0000-0000-00000000b001'), 'submitted',
  'a student cannot pass their own submission');

-- Cy, 300HR trainee
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a3","role":"authenticated"}';
select results_eq($$ select title from public.lessons $$, $$ values ('Advanced philosophy') $$,
  'a 300HR trainee never sees 200HR lessons');
select is((select count(*)::int from public.submissions), 0, 'a student cannot read another student''s submission');

-- Fay, free
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select is((select count(*)::int from public.modules), 0, 'a free account sees no training modules');

-- Tess, teacher
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select is((select count(*)::int from public.lessons), 3, 'staff see every lesson, open or not');
update public.submissions set status = 'passed', feedback = 'Lovely', reviewed_by = '00000000-0000-0000-0000-0000000000c1', reviewed_at = now()
  where id = '00000000-0000-0000-0000-00000000b001';
select is((select status::text from public.submissions where id = '00000000-0000-0000-0000-00000000b001'), 'passed',
  'a teacher can pass a submission');
select throws_ok($$ update public.submissions set body = 'edited' where id = '00000000-0000-0000-0000-00000000b001' $$,
  '42501', null, 'nobody can change what a student submitted');
select throws_ok($$ update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000c1' $$,
  '42501', null, 'a teacher cannot change roles');
select lives_ok($$ update public.profiles set level = 'trainee', program = '200HR' where id = '00000000-0000-0000-0000-0000000000f1' $$,
  'a teacher can enrol a student');

-- Jess, admin
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select lives_ok($$ update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000f1' $$,
  'an admin can change a role');

reset role;
select * from finish();
rollback;
