-- pgTAP tests for View as: a read-only session for a real person can't write; a demo session can.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(10);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000004a1', 'rae@example.com'),     -- real trainee
  ('00000000-0000-0000-0000-0000000004d1', 'demo@example.com'),    -- demo trainee
  ('00000000-0000-0000-0000-0000000004c1', 'tia@example.com');     -- teacher
update public.profiles set level = 'trainee', program = '200HR' where id in ('00000000-0000-0000-0000-0000000004a1', '00000000-0000-0000-0000-0000000004d1');
update public.profiles set is_demo = true where id = '00000000-0000-0000-0000-0000000004d1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000004c1';
update public.modules set opens_on = '2026-01-01';

insert into public.view_as_sessions (staff_id, target_id, target_session_id, read_only) values
  ('00000000-0000-0000-0000-0000000004c1', '00000000-0000-0000-0000-0000000004a1', '00000000-0000-0000-0000-00000000e001', true),
  ('00000000-0000-0000-0000-0000000004c1', '00000000-0000-0000-0000-0000000004d1', '00000000-0000-0000-0000-00000000e002', false);

set local role authenticated;

-- The real trainee, viewed by the teacher: reading works, writing doesn't.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000004a1","role":"authenticated","session_id":"00000000-0000-0000-0000-00000000e001"}';
select ok((select public.view_only()), 'a View as session for a real person is read-only');
select ok((select count(*) from public.modules) > 0, 'they can still read everything they normally see');
select throws_ok($$ insert into public.practice_logs (user_id, kind, minutes, logged_on, request_id)
  values ('00000000-0000-0000-0000-0000000004a1', 'self_practice', 30, current_date, gen_random_uuid()) $$,
  '42501', null, 'logging hours is refused');
update public.profiles set full_name = 'Changed' where id = '00000000-0000-0000-0000-0000000004a1';
select is((select full_name from public.profiles where id = '00000000-0000-0000-0000-0000000004a1'), null, 'their profile is not changed');
select is((select public.sync_my_notifications()), 0, 'the bell shows their unread count without adding notices');
select throws_ok($$ select public.submit_quiz(gen_random_uuid(), array[0]) $$, '42501', null, 'quizzes are not graded into their record');

-- Their own sign-in (a different session) works as usual.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000004a1","role":"authenticated","session_id":"00000000-0000-0000-0000-00000000e999"}';
select lives_ok($$ insert into public.practice_logs (user_id, kind, minutes, logged_on, request_id)
  values ('00000000-0000-0000-0000-0000000004a1', 'self_practice', 30, current_date, gen_random_uuid()) $$, 'the person''s own session still saves');

-- The demo trainee: everything saves.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000004d1","role":"authenticated","session_id":"00000000-0000-0000-0000-00000000e002"}';
select lives_ok($$ insert into public.practice_logs (user_id, kind, minutes, logged_on, request_id)
  values ('00000000-0000-0000-0000-0000000004d1', 'self_practice', 30, current_date, gen_random_uuid()) $$, 'a demo account saves while viewed');

-- Students can't make themselves a demo account.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000004a1","role":"authenticated","session_id":"00000000-0000-0000-0000-00000000e999"}';
select throws_ok($$ update public.profiles set is_demo = true where id = '00000000-0000-0000-0000-0000000004a1' $$,
  '42501', null, 'students can''t mark themselves as a demo account');

-- Students can't see the log.
select is((select count(*)::int from public.view_as_sessions), 0, 'students can''t read the View as log');

select * from finish();
rollback;
