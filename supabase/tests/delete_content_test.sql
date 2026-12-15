-- pgTAP tests for deleting training content: teachers can, students can't, and student essays are never lost.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(5);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com');
update public.profiles set level = 'trainee', program = '200HR' where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c1';
update public.modules set opens_on = '2026-01-01' where program = '200HR' and number = 1;

insert into public.lessons (id, module_id, title, kind, url, sort) values
  ('00000000-0000-0000-0000-00000000d001', (select id from public.modules where program = '200HR' and number = 1), 'Old lecture', 'canva', 'https://www.canva.com/design/x/y/view', 1);
insert into public.lesson_progress (user_id, lesson_id) values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000d001');
insert into public.assignments (id, module_id, title, kind, instructions, sort) values
  ('00000000-0000-0000-0000-00000000f001', (select id from public.modules where program = '200HR' and number = 1), 'Unused', 'essay', 'Write.', 2),
  ('00000000-0000-0000-0000-00000000f002', (select id from public.modules where program = '200HR' and number = 1), 'Answered', 'essay', 'Write.', 3);
insert into public.submissions (assignment_id, user_id, body, request_id) values
  ('00000000-0000-0000-0000-00000000f002', '00000000-0000-0000-0000-0000000000a1', 'My essay.', gen_random_uuid());

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
delete from public.lessons where id = '00000000-0000-0000-0000-00000000d001';
select is((select count(*)::int from public.lessons where id = '00000000-0000-0000-0000-00000000d001'), 1, 'a student cannot delete a lesson');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
delete from public.lessons where id = '00000000-0000-0000-0000-00000000d001';
select is((select count(*)::int from public.lessons where id = '00000000-0000-0000-0000-00000000d001'), 0, 'a teacher can delete a lesson');
select is((select count(*)::int from public.lesson_progress), 0, 'its progress marks go with it');
delete from public.assignments where id = '00000000-0000-0000-0000-00000000f001';
select is((select count(*)::int from public.assignments where id = '00000000-0000-0000-0000-00000000f001'), 0, 'a teacher can delete an assignment nobody has answered');
select throws_ok($$ delete from public.assignments where id = '00000000-0000-0000-0000-00000000f002' $$, '23503', null,
  'an assignment with student work cannot be deleted');
reset role;
select * from finish();
rollback;
