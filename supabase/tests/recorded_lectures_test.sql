-- pgTAP tests for recorded lectures: who can watch, and hours logged once for a teacher to confirm.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(13);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000006a1', 'rio@example.com'),    -- 200HR trainee
  ('00000000-0000-0000-0000-0000000006b1', 'mae@example.com'),    -- 300HR trainee
  ('00000000-0000-0000-0000-0000000006c1', 'tom@example.com'),    -- member
  ('00000000-0000-0000-0000-0000000006d1', 'dee@example.com');    -- teacher
update public.profiles set level = 'trainee', program = '200HR' where id = '00000000-0000-0000-0000-0000000006a1';
update public.profiles set level = 'trainee', program = '300HR' where id = '00000000-0000-0000-0000-0000000006b1';
update public.profiles set level = 'member' where id = '00000000-0000-0000-0000-0000000006c1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000006d1';
update public.modules set opens_on = '2026-01-01';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000006d1","role":"authenticated"}';
insert into public.lecture_recordings (id, program, module_id, title, url, minutes, category_id) values
  ('00000000-0000-0000-0000-00000000a001', '200HR', (select id from public.modules where program = '200HR' and number = 1),
   'Saturday lecture: the yamas', 'https://youtu.be/abc', 90,
   (select id from public.ya_categories where program = '200HR' order by name limit 1));
select is((select count(*)::int from public.lecture_recordings), 1, 'teachers add recordings');
insert into public.lecture_recordings (id, program, title, url, minutes) values
  ('00000000-0000-0000-0000-00000000a002', '300HR', 'Sunday lecture: subtle body', 'https://youtu.be/def', 60);
select is((select count(*)::int from public.lecture_recordings where module_id is null), 1, 'a recording can belong to a training without a module');
select throws_ok($$ insert into public.lecture_recordings (program, module_id, title, url, minutes)
  values ('300HR', (select id from public.modules where program = '200HR' and number = 1), 'Mixed', 'https://youtu.be/x', 5) $$,
  '23514', null, 'a recording''s module is in its training');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000006a1","role":"authenticated"}';
select is((select count(*)::int from public.lecture_recordings), 1, 'trainees in that training can watch');
select is((select count(*)::int from public.lecture_recordings), 1, 'they don''t see the other training''s recordings');
select throws_ok($$ insert into public.lecture_recordings (program, module_id, title, url, minutes)
  values ('200HR', (select id from public.modules where program = '200HR' and number = 1), 'Mine', 'https://youtu.be/x', 5) $$,
  '42501', null, 'students can''t add recordings');
select is((select public.log_recording_watched('00000000-0000-0000-0000-00000000a001')), 'logged', 'watching it through logs the hours');
select is((select public.log_recording_watched('00000000-0000-0000-0000-00000000a001')), 'already', 'once per recording');
select results_eq(
  $$ select minutes, status::text, kind::text, contact from public.practice_logs where recording_id = '00000000-0000-0000-0000-00000000a001' $$,
  $$ values (90, 'pending', 'recording', true) $$,
  'logged as contact hours, waiting for a teacher');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000006b1","role":"authenticated"}';
select is((select count(*)::int from public.lecture_recordings), 1, 'the 300-hour trainee sees only theirs');
select throws_ok($$ select public.log_recording_watched('00000000-0000-0000-0000-00000000a001') $$,
  'P0002', null, 'and can''t log it');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000006c1","role":"authenticated"}';
select is((select count(*)::int from public.lecture_recordings), 0, 'members don''t see training recordings');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000006d1","role":"authenticated"}';
select is((select count(*)::int from public.practice_logs where kind = 'recording'), 1, 'teachers see the hours to confirm');

select * from finish();
rollback;
