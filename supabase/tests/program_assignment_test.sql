-- pgTAP: a log always belongs to the student's assigned program; staff assign programs.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select plan(6);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'Student1@Example.com'),
  ('00000000-0000-0000-0000-0000000000a2', 'student2@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'teacher@example.com');

select is(
  (select email from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'),
  'student1@example.com',
  'new profile stores the sign-in email, lower-cased'
);

update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000b1';
update public.profiles set program = '200HR' where id = '00000000-0000-0000-0000-0000000000a1';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

insert into public.practice_logs (user_id, program, kind, minutes, logged_on, request_id)
  values ('00000000-0000-0000-0000-0000000000a1', '300HR', 'class', 60, '2026-12-12', '00000000-0000-0000-0000-00000000f001');

reset role;
select is(
  (select program::text from public.practice_logs where request_id = '00000000-0000-0000-0000-00000000f001'),
  '200HR',
  'a log is saved under the student''s assigned program, whatever the request says'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';

select throws_ok(
  $$insert into public.practice_logs (user_id, program, kind, minutes, logged_on, request_id)
    values ('00000000-0000-0000-0000-0000000000a2', '200HR', 'class', 60, '2026-12-12', gen_random_uuid())$$,
  '42501',
  null,
  'a student with no assigned program cannot log'
);

select throws_ok(
  $$update public.profiles set program = '200HR' where id = '00000000-0000-0000-0000-0000000000a2'$$,
  '42501',
  null,
  'a student cannot assign their own program'
);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';

update public.profiles set program = '300HR', level = 'trainee' where id = '00000000-0000-0000-0000-0000000000a2';

reset role;
select is(
  (select program::text || '/' || level::text from public.profiles where id = '00000000-0000-0000-0000-0000000000a2'),
  '300HR/trainee',
  'a teacher can assign a program and trainee level'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select throws_ok(
  $$update public.practice_logs set program = '300HR' where request_id = '00000000-0000-0000-0000-00000000f001'$$,
  '42501',
  null,
  'a log''s program cannot be changed after it is saved'
);

select * from finish();
rollback;
