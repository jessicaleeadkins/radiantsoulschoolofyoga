-- pgTAP tests for Members and Students: a person's trainings decide their role, level and what they see.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(20);

insert into private.app_secrets (name, value) values ('stripe_sync', 'test-sync-secret')
  on conflict (name) do update set value = excluded.value;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000008a1', 'ada@example.com'),  -- admin
  ('00000000-0000-0000-0000-0000000008b1', 'bo@example.com'),   -- student
  ('00000000-0000-0000-0000-0000000008c1', 'cy@example.com'),   -- member
  ('00000000-0000-0000-0000-0000000008d1', 'di@example.com');   -- teacher in training
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000008a1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000008d1';
insert into public.modules (id, program, number, title) values
  ('00000000-0000-0000-0000-0000000008e1', '200HR', 91, 'Two hundred'),
  ('00000000-0000-0000-0000-0000000008e2', '300HR', 91, 'Three hundred');

select is((select role::text from public.profiles where id = '00000000-0000-0000-0000-0000000008c1'), 'member', 'someone new is a Member');

-- An admin puts Bo in the 300-hour, and marks the 200-hour graduated.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000008a1","role":"authenticated"}';
insert into public.training_enrolments (user_id, training_code, status) values
  ('00000000-0000-0000-0000-0000000008b1', '200HR', 'graduated'),
  ('00000000-0000-0000-0000-0000000008b1', '300HR', 'active');
reset role;
select results_eq($$ select role::text, level::text, program from public.profiles where id = '00000000-0000-0000-0000-0000000008b1' $$,
  $$ values ('student', 'trainee', '300HR') $$, 'in a training: a Student and a trainee, in that training');
select ok((select graduated_on is not null from public.training_enrolments where user_id = '00000000-0000-0000-0000-0000000008b1' and training_code = '200HR'),
  'graduating records the day');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000008b1","role":"authenticated"}';
select is((select count(*)::int from public.modules where id in ('00000000-0000-0000-0000-0000000008e1', '00000000-0000-0000-0000-0000000008e2')), 2, 'a trainee who graduated another training sees both trainings');
select ok(public.has_membership(), 'in training: member perks included');
select ok('training' = any(public.my_sections()), 'with Training in the menu');
select throws_ok($$ insert into public.training_enrolments (user_id, training_code) values ('00000000-0000-0000-0000-0000000008b1', 'CE-X') $$,
  '42501', null, 'students can''t add themselves to trainings');
reset role;

-- Bo graduates the 300-hour too: a graduate, no membership.
update public.training_enrolments set status = 'graduated' where user_id = '00000000-0000-0000-0000-0000000008b1';
select results_eq($$ select role::text, level::text from public.profiles where id = '00000000-0000-0000-0000-0000000008b1' $$,
  $$ values ('student', 'alumni') $$, 'graduated from everything: still a Student, a graduate');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000008b1","role":"authenticated"}';
select ok(not public.has_membership(), 'graduates don''t get member perks without the membership');
select is((select count(*)::int from public.modules where id in ('00000000-0000-0000-0000-0000000008e1', '00000000-0000-0000-0000-0000000008e2')), 2, 'but keep their trainings to look back on');
select ok(public.module_is_open('00000000-0000-0000-0000-0000000008e2'), 'with every module open');
reset role;

-- Bo joins the membership.
select public.stripe_sync_membership('test-sync-secret', '00000000-0000-0000-0000-0000000008b1', 'cus_b', 'sub_b', 'active', null);
select is((select level::text from public.profiles where id = '00000000-0000-0000-0000-0000000008b1'), 'member', 'a graduate with the membership has member perks');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000008b1","role":"authenticated"}';
select ok('training' = any(public.my_sections()) and public.has_membership(), 'and still sees Training');
reset role;

-- Cy, a member: never sees a training.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000008c1","role":"authenticated"}';
select is((select count(*)::int from public.modules where id in ('00000000-0000-0000-0000-0000000008e1', '00000000-0000-0000-0000-0000000008e2')), 0, 'a Member sees no training');
select ok(not ('training' = any(public.my_sections())), 'and has no Training in the menu');
reset role;

-- The school gives Cy the membership; then takes it back.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000008a1","role":"authenticated"}';
update public.profiles set membership_comp = true where id = '00000000-0000-0000-0000-0000000008c1';
select is((select level::text from public.profiles where id = '00000000-0000-0000-0000-0000000008c1'), 'member', 'the school can give the membership');
update public.profiles set membership_comp = false where id = '00000000-0000-0000-0000-0000000008c1';
select is((select level::text from public.profiles where id = '00000000-0000-0000-0000-0000000008c1'), 'free', 'and take it back');

-- A teacher in a training stays a Teacher.
insert into public.training_enrolments (user_id, training_code) values ('00000000-0000-0000-0000-0000000008d1', '200HR');
select results_eq($$ select role::text, level::text from public.profiles where id = '00000000-0000-0000-0000-0000000008d1' $$,
  $$ values ('teacher', 'trainee') $$, 'a teacher in a training stays a Teacher');

-- Taking someone out of their only training makes them a Member again.
delete from public.training_enrolments where user_id = '00000000-0000-0000-0000-0000000008d1';
update public.profiles set role = 'student' where id = '00000000-0000-0000-0000-0000000008d1';
select is((select role::text from public.profiles where id = '00000000-0000-0000-0000-0000000008d1'), 'member', 'with no training, a Student becomes a Member');

-- A group has to be the training's own.
insert into public.cohorts (id, program, name) values ('00000000-0000-0000-0000-0000000008f1', '200HR', 'Winter');
select throws_ok($$ insert into public.training_enrolments (user_id, training_code, cohort_id)
  values ('00000000-0000-0000-0000-0000000008c1', '300HR', '00000000-0000-0000-0000-0000000008f1') $$,
  '23514', null, 'a group from another training is refused');

select * from finish();
rollback;
