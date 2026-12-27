-- pgTAP tests for private messages between staff and members or students.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(26);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'teach@example.com'),
  ('00000000-0000-0000-0000-0000000000e2', 'admin@example.com'),
  ('00000000-0000-0000-0000-0000000000e3', 'sam@example.com'),
  ('00000000-0000-0000-0000-0000000000e4', 'mo@example.com'),
  ('00000000-0000-0000-0000-0000000000e5', 'lee@example.com'),
  ('00000000-0000-0000-0000-0000000000e6', 'teach2@example.com');
update public.profiles set role = 'teacher', full_name = 'Tara Teacher' where id in ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e6');
update public.profiles set full_name = 'Other Teacher' where id = '00000000-0000-0000-0000-0000000000e6';
update public.profiles set role = 'admin', full_name = 'Ada Admin' where id = '00000000-0000-0000-0000-0000000000e2';
-- Sam is in a training (a Student); Mo and Lee are Members.
insert into public.training_enrolments (user_id, training_code) values ('00000000-0000-0000-0000-0000000000e3', '200HR');
update public.profiles set full_name = 'Sam Student' where id = '00000000-0000-0000-0000-0000000000e3';
update public.profiles set full_name = 'Mo Member' where id = '00000000-0000-0000-0000-0000000000e4';

set local role authenticated;

-- The teacher writes to two people at once.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select is(cardinality(public.start_message(array['00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000e4']::uuid[],
  'Welcome', 'So glad you are here.')), 2, 'staff send one message to a group: one thread each');
select is((select count(distinct group_send_id)::int from public.message_threads), 1, 'the group send is recorded once');
select throws_ok($$ select public.start_message(array['00000000-0000-0000-0000-0000000000e6']::uuid[], 'Hi', 'Hello') $$,
  '22023', 'Messages go to members and students with active accounts.', 'staff don''t message other staff here');
select throws_ok($$ select public.start_message(array['00000000-0000-0000-0000-0000000000e3']::uuid[], ' ', 'Hello') $$,
  '22023', 'Please add a subject (up to 120 characters).', 'a subject is needed');
select throws_ok($$ insert into public.messages (thread_id, sender_id, body)
  select id, '00000000-0000-0000-0000-0000000000e1', 'x' from public.message_threads limit 1 $$, '42501', null,
  'messages are written only through the functions');

-- Sam sees only their own thread, and it's unread.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e3","role":"authenticated"}';
select is((select count(*)::int from public.message_threads), 1, 'a student sees only their own conversation');
select is(public.my_unread_messages(), 1, 'and it is new');
select is((select other_name from public.my_threads()), 'Tara Teacher', 'with the teacher''s name');
select is((select count(*)::int from public.notifications where kind = 'message'), 1, 'the bell has it');
select public.mark_thread_read((select id from public.message_threads));
select is(public.my_unread_messages(), 0, 'opening it marks it read');
select is((select count(*)::int from public.notifications where kind = 'message' and read_at is null), 0, 'and clears the bell');
select ok(public.reply_message((select id from public.message_threads), 'Thank you!') is not null, 'they reply');
select is(jsonb_array_length(public.thread_messages((select id from public.message_threads)) -> 'messages'), 2, 'the thread has both messages');
-- Students write to a teacher, not to other people.
select is(cardinality(public.start_message(array['00000000-0000-0000-0000-0000000000e6']::uuid[], 'A question', 'About module 2')), 1,
  'a student starts a message with a teacher');
select throws_ok($$ select public.start_message(array['00000000-0000-0000-0000-0000000000e4']::uuid[], 'Hi', 'Hello') $$,
  '22023', 'Please choose a teacher to write to.', 'but not with another member or student');
select is((select count(*)::int from public.message_staff()), 3, 'students can see who they can write to');

-- Mo, a Member, can reply but not start one.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e4","role":"authenticated"}';
select throws_ok($$ select public.start_message(array['00000000-0000-0000-0000-0000000000e1']::uuid[], 'Hi', 'Hello') $$,
  '42501', null, 'members don''t start messages');
select ok(public.reply_message((select id from public.message_threads), 'Thanks') is not null, 'members reply');
select throws_ok($$ select public.reply_message((select id from public.message_threads where student_id = '00000000-0000-0000-0000-0000000000e3'), 'Hi') $$,
  'P0002', null, 'and can''t write into someone else''s conversation');

-- The teacher has two new replies; the other teacher sees only their own thread.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select is(public.my_unread_messages(), 2, 'the teacher has the two replies');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e6","role":"authenticated"}';
select is((select count(*)::int from public.message_threads), 1, 'a teacher sees only their own conversations');

-- Admins can read every conversation, but only reply in their own.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select is((select count(*)::int from public.my_threads(true)), 3, 'admins can see every conversation');
select is((select count(*)::int from public.my_threads()), 0, 'their own list is only theirs');
select throws_ok($$ select public.reply_message((select id from public.message_threads limit 1), 'Hi') $$,
  'P0002', null, 'admins read others'' conversations without writing in them');

reset role;
-- View as: a teacher viewing as Sam doesn't see Sam's messages; an admin does.
insert into public.view_as_sessions (staff_id, target_id, target_session_id) values
  ('00000000-0000-0000-0000-0000000000e6', '00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-00000000aa01'),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-00000000aa02');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e3","role":"authenticated","session_id":"00000000-0000-0000-0000-00000000aa01"}';
select is((select count(*)::int from public.my_threads()), 0, 'a teacher in View as doesn''t read a student''s messages');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e3","role":"authenticated","session_id":"00000000-0000-0000-0000-00000000aa02"}';
select is((select count(*)::int from public.my_threads()), 2, 'an admin in View as does');

reset role;
select * from finish();
rollback;
