-- pgTAP tests: who can see a Cue Coach history.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'h-ana@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'h-ben@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'h-tess@example.com'),
  ('00000000-0000-0000-0000-0000000000d1', 'h-ada@example.com');
insert into public.training_enrolments (user_id, training_code, status) values ('00000000-0000-0000-0000-0000000000a1', '200HR', 'graduated');
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c1';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000d1';
insert into public.coach_sessions (id, user_id, mode, style, class_level, depth, input, status, score, result) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000a1', 'cue', 'Hatha', 'all', '200', 'Inhale.', 'done', 80, '{"overall":80}'),
  ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000b1', 'cue', 'Hatha', 'all', '200', 'Exhale.', 'done', 70, '{"overall":70}');
insert into public.view_as_sessions (staff_id, target_id, target_session_id) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000e1'),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000e2'),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000e3');
create temp view seen as select array_agg(right(id::text, 2) order by id) as ids from public.coach_sessions where id::text like '00000000-0000-0000-0000-0000000000f%';
alter view seen set (security_invoker = true);
grant select on seen to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select ids from seen), array['f1'], 'a graduate sees their own history only');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select ids from seen), array['f2'], 'someone outside a training sees their own');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select is((select ids from seen), array['f1'], 'a teacher sees people in a training, and not outside customers');
update public.coach_sessions set teacher_note = 'Lovely.', teacher_note_by = '00000000-0000-0000-0000-0000000000c1', teacher_note_at = now()
 where id in ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f2');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select is((select ids from seen), array['f1','f2'], 'an admin sees everyone');
select is((select teacher_note from public.coach_sessions where id = '00000000-0000-0000-0000-0000000000f1'), 'Lovely.', 'a teacher can leave a note for a student');
select is((select teacher_note from public.coach_sessions where id = '00000000-0000-0000-0000-0000000000f2'), null, 'but not for an outside customer');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated","session_id":"00000000-0000-0000-0000-0000000000e1"}';
select is((select ids from seen), null, 'a teacher in View as doesn''t see an outside customer''s history');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated","session_id":"00000000-0000-0000-0000-0000000000e2"}';
select is((select ids from seen), array['f2'], 'an admin in View as does');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","session_id":"00000000-0000-0000-0000-0000000000e3"}';
select is((select ids from seen), array['f1'], 'a teacher in View as sees a student''s');

select * from finish();
rollback;
