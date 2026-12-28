-- pgTAP tests for Asana Lab attendance.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(7);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000b1', 'teach@example.com'),
  ('00000000-0000-0000-0000-0000000000b2', 'student@example.com'),
  ('00000000-0000-0000-0000-0000000000b3', 'guest@example.com');
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000b1';
insert into public.training_enrolments (user_id, training_code) values ('00000000-0000-0000-0000-0000000000b2', '200HR');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
insert into public.session_blocks (id, title, held_on, minutes, block_type, guests)
  values ('00000000-0000-0000-0000-00000000ab01', 'Asana Lab', current_date, 90, 'asana_lab', 6);
insert into public.block_categories (block_id, program, category_id)
  select '00000000-0000-0000-0000-00000000ab01', '200HR', id from public.ya_categories
  where program = '200HR' and name = 'Techniques, Training & Practice';
select is((select created_by from public.session_blocks where id = '00000000-0000-0000-0000-00000000ab01'),
  '00000000-0000-0000-0000-0000000000b1'::uuid, 'the lab records who made it');
select lives_ok($$ insert into public.attendance (block_id, user_id) values
  ('00000000-0000-0000-0000-00000000ab01', '00000000-0000-0000-0000-0000000000b2') $$, 'a teacher marks a student present');
select throws_ok($$ insert into public.attendance (block_id, user_id) values
  ('00000000-0000-0000-0000-00000000ab01', '00000000-0000-0000-0000-0000000000b3') $$, '23514',
  'Only students in this lab''s training can be marked present.', 'community guests aren''t marked present');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select is((select count(*)::int from public.attendance), 1, 'the student sees their attendance');
select throws_ok($$ insert into public.attendance (block_id, user_id) values
  ('00000000-0000-0000-0000-00000000ab01', '00000000-0000-0000-0000-0000000000b2') $$, '42501', null, 'students can''t mark themselves');
delete from public.session_blocks;
select is((select count(*)::int from public.session_blocks where id = '00000000-0000-0000-0000-00000000ab01'), 1, 'students can''t delete a lab');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
delete from public.session_blocks where id = '00000000-0000-0000-0000-00000000ab01';
select is((select count(*)::int from public.attendance), 0, 'deleting a lab takes its attendance with it');

reset role;
select * from finish();
rollback;
