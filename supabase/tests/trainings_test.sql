-- pgTAP tests for trainings as data: admins add trainings, everything can point at them, codes are checked.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(17);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000007a1', 'ada@example.com'),    -- admin
  ('00000000-0000-0000-0000-0000000007b1', 'ted@example.com'),    -- teacher
  ('00000000-0000-0000-0000-0000000007c1', 'sky@example.com'),    -- 300HR trainee
  ('00000000-0000-0000-0000-0000000007d1', 'cal@example.com');    -- in the CE course
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000007a1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000007b1';
update public.profiles set level = 'trainee', program = '300HR' where id = '00000000-0000-0000-0000-0000000007c1';

select is((select count(*)::int from public.trainings where code in ('200HR', '300HR')), 2, 'the two teacher trainings are the first entries');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000007a1","role":"authenticated"}';
insert into public.trainings (code, name, short_name, kind, pacing, ce_hours, price_cents, member_percent)
  values ('CE-TRAUMA', 'Trauma-informed teaching', 'Trauma-informed', 'ce', 'self_paced', 15, 25000, 20);
select is((select count(*)::int from public.trainings), 3, 'admins add a training');
select throws_ok($$ insert into public.trainings (code, name, short_name) values ('bad code', 'Bad', 'Bad') $$,
  '23514', null, 'codes are checked');
select throws_ok($$ update public.trainings set code = 'CE-OTHER' where code = 'CE-TRAUMA' $$,
  '22023', null, 'a training''s code can''t change');
update public.trainings set open_for_signup = true where code = 'CE-TRAUMA';
select ok((select open_for_signup from public.trainings where code = 'CE-TRAUMA'), 'admins change a training');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000007b1","role":"authenticated"}';
select throws_ok($$ insert into public.trainings (code, name, short_name) values ('CE-X', 'Something', 'Something') $$,
  '42501', null, 'teachers can''t add trainings');
insert into public.modules (program, number, title) values ('CE-TRAUMA', 1, 'Safety and choice');
select is((select count(*)::int from public.modules where program = 'CE-TRAUMA'), 1, 'teachers build modules for a new training');
select throws_ok($$ insert into public.modules (program, number, title) values ('NOPE', 1, 'x') $$,
  '23503', null, 'a module''s training has to exist');
insert into public.ya_categories (program, name, min_minutes, sort) values ('CE-TRAUMA', 'Trauma-informed practice', 0, 1);
insert into public.cohorts (program, name) values ('CE-TRAUMA', 'Spring group');
select is((select count(*)::int from public.cohorts where program = 'CE-TRAUMA'), 1, 'groups can belong to a new training');
insert into public.readings (title, kind, programs) values ('Trauma and the body', 'required', array['CE-TRAUMA']);
select throws_ok($$ insert into public.readings (title, kind, programs) values ('x', 'required', array['NOPE']) $$,
  '23503', null, 'a reading''s trainings have to exist');
select ok((select public.my_reading_programs()) @> array['200HR', '300HR', 'CE-TRAUMA'], 'staff see every training''s readings');
reset role;

update public.profiles set level = 'trainee', program = 'CE-TRAUMA' where id = '00000000-0000-0000-0000-0000000007d1';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000007d1","role":"authenticated"}';
select is((select count(*)::int from public.modules where program = 'CE-TRAUMA'), 1, 'someone in the course sees its modules');
select is((select count(*)::int from public.modules where program <> 'CE-TRAUMA'), 0, 'and not other trainings''');
select is((select public.my_reading_programs()), array['CE-TRAUMA'], 'they see that course''s readings');
select ok((select public.module_is_open(id) from public.modules where program = 'CE-TRAUMA'), 'a self-paced course''s modules are open from the start');
reset role;

-- Pricing a sign-up for a training with its own price: members get its discount.
insert into public.memberships (user_id, status) values ('00000000-0000-0000-0000-0000000007c1', 'active');
insert into public.enrolments (user_id, program, plan, status) values ('00000000-0000-0000-0000-0000000007c1', 'CE-TRAUMA', 'full', 'requested');
select is((select total_cents from public.enrolments where program = 'CE-TRAUMA'), 20000, 'a course is priced from its own price and member discount');
select is((select discount_note from public.enrolments where program = 'CE-TRAUMA'), 'Members'' discount', 'the discount is named');

select * from finish();
rollback;
