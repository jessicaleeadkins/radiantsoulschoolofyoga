-- pgTAP tests: challenges reach the right trainees, practices answer only their own challenges,
-- and flashcard progress is private.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'ben@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com');
insert into public.cohorts (id, name, program) values
  ('00000000-0000-0000-0000-0000000000d1', 'Winter', '200HR'),
  ('00000000-0000-0000-0000-0000000000d2', 'Spring', '200HR');
update public.profiles set level = 'trainee', program = '200HR', cohort_id = '00000000-0000-0000-0000-0000000000d1' where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set level = 'trainee', program = '200HR', cohort_id = '00000000-0000-0000-0000-0000000000d2' where id = '00000000-0000-0000-0000-0000000000b1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c1';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
insert into public.coach_challenges (id, title, prompt, mode, style, program, cohort_id, created_by) values
  ('00000000-0000-0000-0000-0000000000e1', 'Cue Warrior II', 'Use one Sanskrit term and link to breath.', 'cue', 'Hatha', '200HR',
   '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1');
select is((select count(*)::int from public.coach_challenges), 1, 'teachers set a challenge');

reset role;
select is((select array_agg(user_id::text) from public.notifications where kind = 'coach_challenge'),
  array['00000000-0000-0000-0000-0000000000a1'], 'only that cohort hears about it');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.coach_challenges), 1, 'the cohort sees it');
insert into public.coach_sessions (user_id, mode, style, class_level, depth, input, challenge_id) values
  ('00000000-0000-0000-0000-0000000000a1', 'cue', 'Hatha', 'all', '200', 'Inhale...', '00000000-0000-0000-0000-0000000000e1');
select is((select count(*)::int from public.coach_sessions where challenge_id is not null), 1, 'and answers it');
insert into public.coach_sessions (user_id, mode, style, class_level, depth, input, theme, seconds) values
  ('00000000-0000-0000-0000-0000000000a1', 'dharma', 'Hatha', 'all', '200', 'Today we explore steadiness...', 'Sthira', 95);
select is((select seconds from public.coach_sessions where mode = 'dharma'), 95, 'Dharma talks are saved with their speaking time');
insert into public.sanskrit_progress (user_id, term, box, due_on) values ('00000000-0000-0000-0000-0000000000a1', 'Tadasana', 2, current_date + 1);

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*)::int from public.coach_challenges), 0, 'other cohorts don''t see it');
select throws_ok($$ insert into public.coach_sessions (user_id, mode, style, class_level, depth, input, challenge_id) values
  ('00000000-0000-0000-0000-0000000000b1', 'cue', 'Hatha', 'all', '200', 'x', '00000000-0000-0000-0000-0000000000e1') $$,
  '42501', null, 'or answer it');
select is((select count(*)::int from public.sanskrit_progress), 0, 'flashcard progress is private');
select throws_ok($$ insert into public.coach_challenges (title, prompt, mode, style) values ('x', 'y', 'cue', 'Hatha') $$,
  '42501', null, 'students can''t set challenges');

reset role;
select * from finish();
rollback;
