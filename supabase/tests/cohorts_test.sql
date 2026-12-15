-- pgTAP tests for cohorts: one curriculum per program, each cohort with its own module dates.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'ben@example.com'),
  ('00000000-0000-0000-0000-0000000000d1', 'dee@example.com'),
  ('00000000-0000-0000-0000-0000000000e1', 'eli@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com');
insert into public.cohorts (id, program, name, starts_on) values
  ('00000000-0000-0000-0000-00000000c0a1', '200HR', 'Winter', '2026-01-01'),
  ('00000000-0000-0000-0000-00000000c0b1', '200HR', 'Spring', '2099-03-01'),
  ('00000000-0000-0000-0000-00000000c0c1', '300HR', 'Embodiment', '2026-01-01');
update public.profiles set level = 'trainee', program = '200HR', cohort_id = '00000000-0000-0000-0000-00000000c0a1' where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set level = 'trainee', program = '200HR', cohort_id = '00000000-0000-0000-0000-00000000c0b1' where id = '00000000-0000-0000-0000-0000000000b1';
update public.profiles set level = 'alumni', program = '200HR' where id = '00000000-0000-0000-0000-0000000000d1';
update public.profiles set level = 'trainee', program = '200HR' where id = '00000000-0000-0000-0000-0000000000e1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c1';

insert into public.lessons (id, module_id, title, kind, url, sort) values
  ('00000000-0000-0000-0000-00000000d001', (select id from public.modules where program = '200HR' and number = 1), 'M1 lecture', 'canva', 'https://www.canva.com/design/x/y/view', 1),
  ('00000000-0000-0000-0000-00000000d002', (select id from public.modules where program = '200HR' and number = 2), 'M2 lecture', 'canva', 'https://www.canva.com/design/x/z/view', 1);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
insert into public.cohort_module_dates (cohort_id, module_id, opens_on) values
  ('00000000-0000-0000-0000-00000000c0a1', (select id from public.modules where program = '200HR' and number = 1), '2026-01-10'),
  ('00000000-0000-0000-0000-00000000c0b1', (select id from public.modules where program = '200HR' and number = 1), '2099-03-10'),
  ('00000000-0000-0000-0000-00000000c0b1', (select id from public.modules where program = '200HR' and number = 2), '2026-01-10');
select is((select count(*)::int from public.cohort_module_dates), 3, 'a teacher sets each cohort''s module dates');
select throws_ok($$ insert into public.cohort_module_dates (cohort_id, module_id, opens_on) values
  ('00000000-0000-0000-0000-00000000c0c1', (select id from public.modules where program = '200HR' and number = 1), '2026-01-10') $$,
  '22023', null, 'a cohort only gets dates for its own program''s modules');
select is((select d.opens_on from public.module_dates_for('00000000-0000-0000-0000-0000000000c1') d
  join public.modules m on m.id = d.module_id where m.program = '200HR' and m.number = 1), '2026-01-10'::date,
  'teachers see each module from its earliest cohort date');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.lessons where id = '00000000-0000-0000-0000-00000000d001'), 1, 'Winter sees Module 1 on Winter''s date');
select is((select count(*)::int from public.lessons where id = '00000000-0000-0000-0000-00000000d002'), 0, 'but not Module 2, open only for Spring');
select is((select count(*)::int from public.cohort_module_dates), 1, 'a student reads only their own cohort''s dates');
select is((select count(*)::int from public.module_dates_for('00000000-0000-0000-0000-0000000000b1')), 0, 'and nobody else''s schedule');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*)::int from public.lessons where id = '00000000-0000-0000-0000-00000000d001'), 0, 'Spring waits for its own Module 1 date');
select is((select count(*)::int from public.lessons where id = '00000000-0000-0000-0000-00000000d002'), 1, 'and sees Module 2 on Spring''s date');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select is((select count(*)::int from public.lessons), 2, 'graduates keep every module of their program');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select is((select count(*)::int from public.lessons), 0, 'a trainee not yet in a cohort waits until a teacher places them');

reset role;
update public.modules set opens_on = '2026-01-10' where program = '200HR' and number = 1;
set local role authenticated;
select is((select count(*)::int from public.lessons), 1, 'without a cohort, the program''s own dates still apply');
reset role;
select * from finish();
rollback;
