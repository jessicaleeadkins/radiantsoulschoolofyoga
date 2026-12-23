-- pgTAP tests for assignment credits, category checks and the class library.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'ben@example.com'),
  ('00000000-0000-0000-0000-0000000000f1', 'fay@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com');
update public.profiles set level = 'trainee', program = '200HR' where id in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1');
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c1';
update public.modules set opens_on = '2026-01-01' where program = '200HR' and number = 1;

insert into public.ya_categories (id, program, name, min_minutes, sort) values
  ('00000000-0000-0000-0000-0000000000c2', '200HR', 'Yoga Humanities', 1800, 3),
  ('00000000-0000-0000-0000-0000000000c3', '300HR', 'Philosophy', 4200, 4);

select throws_ok(
  $$ insert into public.assignments (module_id, title, category_id)
     values ((select id from public.modules where program = '200HR' and number = 1), 'Essay', '00000000-0000-0000-0000-0000000000c3') $$,
  '23514', null, 'an assignment cannot credit another program''s category');

insert into public.assignments (id, module_id, title, kind, credit_minutes, category_id) values
  ('00000000-0000-0000-0000-00000000f001', (select id from public.modules where program = '200HR' and number = 1), 'Reading', 'reading', 90, '00000000-0000-0000-0000-0000000000c2');
insert into public.submissions (assignment_id, user_id, body, status, request_id) values
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a1', 'Takeaway', 'passed', gen_random_uuid()),
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000b1', 'Takeaway', 'submitted', gen_random_uuid());
insert into public.library_classes (title, url, access) values
  ('Free flow', 'https://youtu.be/aaaaaaaaaaa', 'free'),
  ('Member flow', 'https://youtu.be/bbbbbbbbbbb', 'members');
insert into public.library_classes (title, url, access, published) values
  ('Draft flow', 'https://youtu.be/ccccccccccc', 'members', false);

set local role authenticated;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select results_eq($$ select minutes from public.assignment_credits('00000000-0000-0000-0000-0000000000a1') $$, $$ values (90) $$,
  'a passed reading credits its minutes');
select is((select count(*)::int from public.assignment_credits('00000000-0000-0000-0000-0000000000b1')), 0,
  'a student cannot read another student''s credits');
select is((select count(*)::int from public.library_classes), 2, 'a trainee sees all published library classes');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*)::int from public.assignment_credits('00000000-0000-0000-0000-0000000000b1')), 0,
  'work waiting for review credits nothing');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select is((select count(*)::int from public.library_classes), 0, 'a free account watches no video until it''s bought, free-marked ones included');
select throws_ok($$ insert into public.library_classes (title, url) values ('x', 'https://youtu.be/ddddddddddd') $$,
  '42501', null, 'a student cannot add library classes');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select is((select count(*)::int from public.library_classes), 3, 'staff see drafts too');
select results_eq($$ select minutes from public.assignment_credits('00000000-0000-0000-0000-0000000000a1') $$, $$ values (90) $$,
  'staff can read a student''s credits');

reset role;
select * from finish();
rollback;
