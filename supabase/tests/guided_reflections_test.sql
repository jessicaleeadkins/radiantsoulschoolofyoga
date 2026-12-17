-- pgTAP tests for guided reflections: prompts with word limits, answers kept per prompt, notes per answer.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(11);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000003a1', 'gia@example.com'),   -- 200HR trainee
  ('00000000-0000-0000-0000-0000000003c1', 'tara@example.com');  -- teacher
update public.profiles set level = 'trainee', program = '200HR' where id = '00000000-0000-0000-0000-0000000003a1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000003c1';
update public.modules set opens_on = '2026-01-01';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000003c1","role":"authenticated"}';

insert into public.content_bank (id, item_type, title, assignment_kind, prompts) values
  ('00000000-0000-0000-0000-00000000c001', 'assignment', 'Week one reflection', 'guided',
   '[{"id":"p1","text":"What did you notice?","min_words":50,"max_words":2000},
     {"id":"p2","text":"What will you change?","min_words":50,"max_words":300}]');
insert into public.assignments (id, module_id, bank_id, title, kind, prompts) values
  ('00000000-0000-0000-0000-00000000c101', (select id from public.modules where program = '200HR' and number = 1),
   '00000000-0000-0000-0000-00000000c001', 'Week one reflection', 'guided',
   (select prompts from public.content_bank where id = '00000000-0000-0000-0000-00000000c001')),
  ('00000000-0000-0000-0000-00000000c102', (select id from public.modules where program = '200HR' and number = 2),
   '00000000-0000-0000-0000-00000000c001', 'Week one reflection', 'guided',
   (select prompts from public.content_bank where id = '00000000-0000-0000-0000-00000000c001'));

update public.content_bank
   set prompts = prompts || '[{"id":"p3","text":"Which sutra speaks to this?","min_words":50,"max_words":500}]'
 where id = '00000000-0000-0000-0000-00000000c001';
select is((select count(*)::int from public.assignments where bank_id = '00000000-0000-0000-0000-00000000c001' and jsonb_array_length(prompts) = 3),
  2, 'a prompt added in the bank reaches every module');

update public.assignments set prompts = prompts - 2 where id = '00000000-0000-0000-0000-00000000c101';
select is((select jsonb_array_length(prompts) from public.assignments where id = '00000000-0000-0000-0000-00000000c102'),
  2, 'a prompt removed in one module reaches the others');

select throws_ok($$ insert into public.assignments (module_id, title, kind) values
  ((select id from public.modules where program = '200HR' and number = 1), 'No prompts', 'guided') $$,
  '23514', null, 'a guided reflection needs at least one prompt');
select throws_ok($$ insert into public.assignments (module_id, title, kind, prompts) values
  ((select id from public.modules where program = '200HR' and number = 1), 'Too long', 'guided',
   '[{"id":"p1","text":"Write","min_words":50,"max_words":2500}]') $$,
  '23514', null, '2,000 words is the most a prompt can ask for');
select throws_ok($$ insert into public.assignments (module_id, title, kind, prompts) values
  ((select id from public.modules where program = '200HR' and number = 1), 'Backwards', 'guided',
   '[{"id":"p1","text":"Write","min_words":400,"max_words":300}]') $$,
  '23514', null, 'the minimum is not more than the maximum');
select throws_ok($$ insert into public.assignments (module_id, title, kind, prompts) values
  ((select id from public.modules where program = '200HR' and number = 1), 'Blank', 'guided',
   '[{"id":"p1","text":"","min_words":50,"max_words":300}]') $$,
  '23514', null, 'every prompt has wording');
select lives_ok($$ insert into public.assignments (module_id, title, kind) values
  ((select id from public.modules where program = '200HR' and number = 1), 'Plain essay', 'essay') $$,
  'essays need no prompts');

-- The trainee answers.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000003a1","role":"authenticated"}';
select throws_ok($$ insert into public.submissions (assignment_id, user_id, body, answers, answer_feedback, request_id) values
  ('00000000-0000-0000-0000-00000000c102', '00000000-0000-0000-0000-0000000003a1', 'x', '[]', '{"p1":"Great"}', gen_random_uuid()) $$,
  '42501', null, 'students can''t send teachers'' notes');
insert into public.submissions (id, assignment_id, user_id, body, answers, request_id) values
  ('00000000-0000-0000-0000-00000000c201', '00000000-0000-0000-0000-00000000c102', '00000000-0000-0000-0000-0000000003a1',
   'What did you notice?' || chr(10) || 'My breath.', '[{"prompt_id":"p1","prompt":"What did you notice?","text":"My breath."}]', gen_random_uuid());

-- The teacher notes one answer.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000003c1","role":"authenticated"}';
update public.submissions set status = 'needs_revision', feedback = 'Close.', answer_feedback = '{"p1":"Say more about how it felt."}'
 where id = '00000000-0000-0000-0000-00000000c201';
select is((select answer_feedback->>'p1' from public.submissions where id = '00000000-0000-0000-0000-00000000c201'),
  'Say more about how it felt.', 'teachers leave a note under one answer');
select throws_ok($$ update public.submissions set answers = '[]' where id = '00000000-0000-0000-0000-00000000c201' $$,
  '42501', null, 'a review can''t change the answers');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000003a1","role":"authenticated"}';
select is((select answer_feedback->>'p1' from public.submissions where id = '00000000-0000-0000-0000-00000000c201'),
  'Say more about how it felt.', 'the student sees the note on their answer');

select * from finish();
rollback;
