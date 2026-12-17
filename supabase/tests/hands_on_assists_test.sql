-- pgTAP tests for hands-on assists: approved scenarios for 300-hour trainees, keys only after answering.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000003a1', 'three@example.com'),  -- 300HR trainee
  ('00000000-0000-0000-0000-0000000003a2', 'two@example.com'),    -- 200HR trainee
  ('00000000-0000-0000-0000-0000000003c1', 'teach@example.com');  -- teacher
update public.profiles set level = 'trainee', program = '300HR' where id = '00000000-0000-0000-0000-0000000003a1';
update public.profiles set level = 'trainee', program = '200HR' where id = '00000000-0000-0000-0000-0000000003a2';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000003c1';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000003c1","role":"authenticated"}';

insert into public.assist_scenarios (id, pose, title, situation, regions, directions, key_cue, status, approved_by) values
  ('00000000-0000-0000-0000-00000000a501', 'Downward-Facing Dog (Adho Mukha Svanasana)', 'Shoulders to ears',
   'A student''s shoulders creep toward their ears.', '{shoulder-blades,sacrum}', '{"shoulder-blades":"lengthen","sacrum":"lengthen"}',
   'Broaden across your upper back.', 'approved', '00000000-0000-0000-0000-0000000003c1');
insert into public.assist_scenarios (id, pose, title, situation, should_touch, alternative, status) values
  ('00000000-0000-0000-0000-00000000a502', 'Child''s Pose (Balasana)', 'Flinches', 'A student flinched when you walked past.', false,
   'Offer a bolster and a verbal cue.', 'draft');

select throws_ok($$ insert into public.assist_scenarios (pose, title, situation, should_touch, regions) values ('x', 'y', 'z', false, '{sacrum}') $$,
  '23514', null, 'a no-touch scenario has no hand placements');
select throws_ok($$ insert into public.assist_scenarios (pose, title, situation, regions) values ('x', 'y', 'z', '{elbows}') $$,
  '23514', null, 'regions come from the body map');
select throws_ok($$ update public.assist_scenarios set status = 'approved' where id = '00000000-0000-0000-0000-00000000a502' $$,
  '23514', null, 'approving records who approved it');

-- A 300-hour trainee sees approved scenarios, without keys.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000003a1","role":"authenticated"}';
select ok(public.can_practice_assists(), '300-hour trainees practice assists');
select is((select array_agg(title) from public.assist_practice_list()), array['Shoulders to ears'], 'only approved scenarios are listed');
select is((select count(*)::int from public.assist_scenarios), 0, 'the answer keys stay out of reach');

insert into public.coach_sessions (id, user_id, mode, style, class_level, depth, pose, input, assist_scenario_id) values
  ('00000000-0000-0000-0000-00000000a601', '00000000-0000-0000-0000-0000000003a1', 'assist', 'Hands-on assist', 'all', '300',
   'Downward-Facing Dog', '{"touch":true}', '00000000-0000-0000-0000-00000000a501');
select is((public.assist_key('00000000-0000-0000-0000-00000000a601'))->'regions', '["shoulder-blades", "sacrum"]'::jsonb,
  'once they answer, the key for their practice comes back');

-- A 200-hour trainee doesn't.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000003a2","role":"authenticated"}';
select ok(not public.can_practice_assists(), '200-hour trainees don''t practice assists');
select is((select count(*)::int from public.assist_practice_list()), 0, 'and see no scenarios');
select is(public.assist_key('00000000-0000-0000-0000-00000000a601'), null, 'or anyone else''s key');

-- Teachers see everything and approve.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000003c1","role":"authenticated"}';
select is((select count(*)::int from public.assist_scenarios), 2, 'teachers see drafts too');
select lives_ok($$ update public.assist_scenarios set status = 'approved', approved_by = '00000000-0000-0000-0000-0000000003c1', approved_at = now()
  where id = '00000000-0000-0000-0000-00000000a502' $$, 'and approve them');

select * from finish();
rollback;
