-- pgTAP tests for streaks: weeks in a row, gentle rules, on-demand practice, study days, teacher list, milestones.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(16);

-- The streak rule itself (dates relative to this week's Monday, so the test holds any day).
create temp table wk as select private.monday(public.school_today()) as m;
grant select on wk to authenticated;
select is((select weeks from private.week_streak('{}', null, public.school_today())), 0, 'no activity, no streak');
select is((select weeks from private.week_streak(array[(select m from wk) - 7, (select m from wk) - 14, (select m from wk) - 21], null, public.school_today())),
  3, 'this week doesn''t break a streak before it''s over');
select is((select weeks from private.week_streak(array[(select m from wk), (select m from wk) - 7], null, public.school_today())),
  2, 'this week counts once it has activity');
select is((select weeks from private.week_streak(array[(select m from wk), (select m from wk) - 14, (select m from wk) - 21], null, public.school_today())),
  3, 'one missed week is forgiven');
select is((select weeks from private.week_streak(array[(select m from wk), (select m from wk) - 7, (select m from wk) - 42], null, public.school_today())),
  2, 'a long gap still ends a streak');
select is((select weeks from private.week_streak(array[(select m from wk), (select m from wk) - 28],
  array[(select m from wk) - 7, (select m from wk) - 14, (select m from wk) - 21], public.school_today())),
  2, 'training breaks are skipped');

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000005a1', 'sol@example.com'),   -- 200HR trainee
  ('00000000-0000-0000-0000-0000000005b1', 'kai@example.com'),   -- member
  ('00000000-0000-0000-0000-0000000005c1', 'ines@example.com');  -- teacher
update public.profiles set level = 'trainee', program = '200HR', full_name = 'Sol' where id = '00000000-0000-0000-0000-0000000005a1';
update public.profiles set level = 'member' where id = '00000000-0000-0000-0000-0000000005b1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000005c1';
insert into public.library_classes (id, title, url, access) values ('00000000-0000-0000-0000-00000000f001', 'Slow flow', 'https://youtu.be/x', 'members');
insert into public.readings (id, title, programs) values ('00000000-0000-0000-0000-00000000f101', 'The manual', '{200HR}');

-- Three weeks of on-demand practice for the member, ending last week (today stays free for the test below).
insert into public.library_practices (user_id, class_id, practiced_on, minutes)
select '00000000-0000-0000-0000-0000000005b1', '00000000-0000-0000-0000-00000000f001', (select m from wk) - 7 * g, 30 from generate_series(1, 3) g;

set local role authenticated;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005b1","role":"authenticated"}';
select is((select (public.my_streaks() -> 'practice' ->> 'weeks')::int), 3, 'on-demand classes count toward the practice streak');
select is((select public.my_streaks() -> 'study'), 'null'::jsonb, 'members have no study streak');
select throws_ok($$ insert into public.library_practices (class_id, practiced_on, minutes)
  values ('00000000-0000-0000-0000-00000000f001', public.school_today() - 3, 30) $$,
  '42501', null, 'practice can only be logged for today');
select lives_ok($$ insert into public.library_practices (class_id, minutes) values ('00000000-0000-0000-0000-00000000f001', 30) $$,
  'today''s practice is logged by the player');
select ok((select public.sync_my_notifications()) >= 1, 'the bell checks for milestones');
select is((select count(*)::int from public.notifications where user_id = '00000000-0000-0000-0000-0000000005b1' and kind = 'streak_milestone'),
  1, 'four weeks in a row earns a milestone notice, once');
select throws_ok($$ select * from public.study_overview() $$, '42501', null, 'students can''t see the teacher list');

-- The trainee opens a reading: a study day.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005a1","role":"authenticated"}';
insert into public.reading_opens (reading_id) values ('00000000-0000-0000-0000-00000000f101');
select is((select (public.my_streaks() -> 'study' ->> 'this_week')::int), 1, 'opening a reading counts as a study day');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000005c1","role":"authenticated"}';
select is((select this_week from public.study_overview() where user_id = '00000000-0000-0000-0000-0000000005a1'), 1,
  'teachers see each trainee''s study this week');
insert into public.training_breaks (program, starts_on, ends_on, label) values ('200HR', (select m from wk), (select m from wk) + 6, 'Winter break');
select ok((select on_break from public.study_overview() where user_id = '00000000-0000-0000-0000-0000000005a1'), 'and who is on a break');

select * from finish();
rollback;
