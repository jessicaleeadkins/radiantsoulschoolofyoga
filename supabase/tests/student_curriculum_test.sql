-- pgTAP tests for one student's own curriculum: module overrides, elective tracks, extra items.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(13);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'ben@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com');
insert into public.cohorts (id, program, name) values ('00000000-0000-0000-0000-00000000c0a1', '300HR', 'Embodiment');
update public.profiles set level = 'trainee', program = '300HR', cohort_id = '00000000-0000-0000-0000-00000000c0a1'
  where id in ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1');
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c1';
insert into public.cohort_module_dates (cohort_id, module_id, opens_on)
  select '00000000-0000-0000-0000-00000000c0a1', id, '2026-01-10' from public.modules where program = '300HR' and number = 10;

insert into public.assignments (id, module_id, title, kind, instructions, sort, track, only_for) values
  ('00000000-0000-0000-0000-00000000f001', (select id from public.modules where program = '300HR' and number = 10), 'Kundalini reading', 'reading', 'Read.', 1, 'Kundalini', null),
  ('00000000-0000-0000-0000-00000000f002', (select id from public.modules where program = '300HR' and number = 10), 'Healing reading', 'reading', 'Read.', 2, 'Healing-Centered', null),
  ('00000000-0000-0000-0000-00000000f003', (select id from public.modules where program = '300HR' and number = 10), 'Shared reflection', 'essay', 'Write.', 3, null, null),
  ('00000000-0000-0000-0000-00000000f004', (select id from public.modules where program = '300HR' and number = 10), 'Ana''s make-up essay', 'essay', 'Write.', 4, null, '00000000-0000-0000-0000-0000000000a1');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.assignments), 4, 'with no track chosen, a student sees every track, plus their own extra');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*)::int from public.assignments where id = '00000000-0000-0000-0000-00000000f004'), 0, 'nobody else sees an extra made for one student');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
insert into public.track_choices (user_id, module_id, track)
  values ('00000000-0000-0000-0000-0000000000a1', (select id from public.modules where program = '300HR' and number = 10), 'Kundalini');
select is((select count(*)::int from public.track_choices), 1, 'a teacher chooses a student''s elective track');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select array_agg(title order by sort) from public.assignments),
  array['Kundalini reading', 'Shared reflection', 'Ana''s make-up essay'], 'then the student sees their track and the shared work');
select throws_ok($$ insert into public.track_choices (user_id, module_id, track)
  values ('00000000-0000-0000-0000-0000000000a1', (select id from public.modules where program = '300HR' and number = 10), 'Healing-Centered') $$,
  '42501', null, 'students can''t change their own track');

-- One student's own dates.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
insert into public.student_module_dates (user_id, module_id, opens_on)
  values ('00000000-0000-0000-0000-0000000000b1', (select id from public.modules where program = '300HR' and number = 10), null);
insert into public.student_module_dates (user_id, module_id, opens_on)
  values ('00000000-0000-0000-0000-0000000000b1', (select id from public.modules where program = '300HR' and number = 11), '2026-01-01');
select is((select count(*)::int from public.student_module_dates), 2, 'a teacher opens or closes a module for one student');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*)::int from public.assignments), 0, 'closed for Ben, even though his cohort''s date has passed');
select is((select d.opens_on from public.module_dates_for('00000000-0000-0000-0000-0000000000b1') d
  join public.modules m on m.id = d.module_id where m.program = '300HR' and m.number = 11), '2026-01-01'::date,
  'and Module 11 opens early, for him alone');
select is((select count(*)::int from public.student_module_dates), 2, 'a student sees their own dates');
select throws_ok($$ insert into public.student_module_dates (user_id, module_id, opens_on)
  values ('00000000-0000-0000-0000-0000000000b1', (select id from public.modules where program = '300HR' and number = 12), '2026-01-01') $$,
  '42501', null, 'but can''t change them');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.student_module_dates), 0, 'or see anyone else''s');
select is((select count(*)::int from public.assignments), 3, 'Ana still follows her cohort''s dates');
reset role;
select throws_ok($$ insert into public.assignments (module_id, title, kind, instructions, sort, track) values
  ((select id from public.modules where program = '200HR' and number = 1), 'X', 'essay', 'Write.', 9, 'Kundalini') $$,
  '22023', null, 'elective tracks are only for 300HR');
select * from finish();
rollback;
