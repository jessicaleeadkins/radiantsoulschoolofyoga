-- pgTAP tests for the Cue Coach: who sees it, who can change a practice, and teacher notes.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'ben@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com');
update public.profiles set level = 'trainee', program = '200HR', full_name = 'Ana' where id = '00000000-0000-0000-0000-0000000000a1';
insert into public.training_enrolments (user_id, training_code) values ('00000000-0000-0000-0000-0000000000a1', '200HR') on conflict do nothing;
update public.profiles set level = 'member' where id = '00000000-0000-0000-0000-0000000000b1';
update public.profiles set role = 'teacher', full_name = 'Tess' where id = '00000000-0000-0000-0000-0000000000c1';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select ok('coach' = any(public.my_sections()), 'trainees see the Cue Coach');
insert into public.coach_sessions (id, user_id, mode, style, class_level, depth, input) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000a1', 'cue', 'Hatha', 'all', '200', 'Inhale, reach up.');
update public.coach_sessions set status = 'done', score = 80, result = '{"overall":80}' where id = '00000000-0000-0000-0000-0000000000f1';
select is((select score from public.coach_sessions), 80, 'a trainee finishes their own practice');
select throws_ok($$ update public.coach_sessions set score = 100 $$, '42501', null, 'but can''t change it once it''s scored');
select throws_ok($$ update public.coach_sessions set teacher_note = 'Great!' $$, '42501', null, 'or write a teacher''s note');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select ok('coach' = any(public.my_sections()), 'members see it, for their 3-practice trial');
select is((select count(*)::int from public.coach_sessions), 0, 'or anyone else''s practices');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
update public.coach_sessions set teacher_note = 'Lovely grounding.', teacher_note_by = '00000000-0000-0000-0000-0000000000c1', teacher_note_at = now();
select is((select teacher_note from public.coach_sessions), 'Lovely grounding.', 'teachers leave a note');
select throws_ok($$ update public.coach_sessions set score = 10 $$, '42501', null, 'but don''t change the score');

reset role;
select is((select title from public.notifications where user_id = '00000000-0000-0000-0000-0000000000a1' and kind = 'coach_note'),
  'Tess left a note on your practice', 'the trainee hears about the note');

select * from finish();
rollback;
