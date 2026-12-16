-- pgTAP tests for the notification bell: who gets told about what, and what people can do with them.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(22);

insert into private.app_secrets (name, value) values ('stripe_sync', 'test-sync-secret')
  on conflict (name) do update set value = excluded.value;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'ben@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com'),
  ('00000000-0000-0000-0000-0000000000f1', 'jess@example.com');
update public.profiles set full_name = 'Ana', level = 'trainee', program = '200HR', created_at = now() - interval '30 days' where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set full_name = 'Ben', level = 'free' where id = '00000000-0000-0000-0000-0000000000b1';
update public.profiles set full_name = 'Tess', role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c1';
update public.profiles set full_name = 'Jess', role = 'admin' where id = '00000000-0000-0000-0000-0000000000f1';

create temp view n as select user_id, kind, title, body, href from public.notifications;
grant select on n to authenticated;

-- Essays
update public.modules set opens_on = null;
insert into public.modules (id, program, number, title, opens_on) values
  ('00000000-0000-0000-0000-0000000000e1', '200HR', 99, 'Yoga Philosophy', public.school_today() - 2);
insert into public.assignments (id, module_id, title, kind) values
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000e1', 'Reflect on the Sutras', 'essay');
insert into public.submissions (id, assignment_id, user_id, body, request_id) values
  ('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000a1', 'My essay', gen_random_uuid());
select is((select count(*)::int from n where kind = 'review_essay'), 2, 'teachers and admins hear about a new essay');
select is((select body from n where kind = 'review_essay' limit 1), 'Ana · Reflect on the Sutras', 'with who and what');
update public.submissions set status = 'passed', feedback = 'Lovely' where id = '00000000-0000-0000-0000-0000000000e3';
select is((select title from n where user_id = '00000000-0000-0000-0000-0000000000a1' and kind = 'work_returned'), 'Your essay passed',
  'the student hears when it comes back');

-- Announcements go to their audience, not the person who posted.
insert into public.announcements (title, body, audience, created_by) values
  ('Graduation date', 'June 1', 'trainees', '00000000-0000-0000-0000-0000000000f1');
select is((select array_agg(user_id::text order by user_id) from n where kind = 'announcement'),
  array['00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c1'],
  'a trainee announcement reaches trainees and teachers');

-- Forum: staff hear about new posts; the author and others in the thread hear about replies.
insert into public.forum_posts (id, author_id, title, body) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b1', 'Wrist pain in plank', 'Any tips?');
select is((select count(*)::int from n where kind = 'forum_post'), 2, 'teachers and admins hear about a new post');
insert into public.forum_replies (post_id, author_id, body) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a1', 'Try fists');
select is((select title from n where user_id = '00000000-0000-0000-0000-0000000000b1' and kind = 'forum_reply'), 'Ana replied to your post',
  'the author hears about a reply');
select is((select count(*)::int from n where user_id = '00000000-0000-0000-0000-0000000000a1' and kind = 'forum_reply'), 0,
  'nobody is told about their own reply');
insert into public.forum_replies (post_id, author_id, body) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'Spread your fingers');
select is((select title from n where user_id = '00000000-0000-0000-0000-0000000000a1' and kind = 'forum_reply'), 'Tess also replied',
  'others in the thread hear too');

-- Settings: someone who turned community off isn't told.
insert into public.notification_settings (user_id, community) values ('00000000-0000-0000-0000-0000000000b1', false);
insert into public.forum_replies (post_id, author_id, body) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'And breathe');
select is((select count(*)::int from n where user_id = '00000000-0000-0000-0000-0000000000b1' and kind = 'forum_reply'), 2,
  'turning a kind off in Settings stops new ones');

-- Library
insert into public.library_classes (title, url, created_by) values ('Yin for hips', 'https://youtu.be/x', '00000000-0000-0000-0000-0000000000c1');
select is((select count(*)::int from n where kind = 'library_video'), 3, 'a new library video reaches everyone but who added it');

-- People and payments
insert into public.access_requests (email, full_name) values ('new@example.com', 'Nova');
select is((select array_agg(user_id::text) from n where kind = 'signup_request'), array['00000000-0000-0000-0000-0000000000f1'],
  'admins hear about a sign-up waiting');
insert into public.access_requests (email, full_name, status) values ('ben@example.com', 'Ben', 'pending')
  on conflict (email) do update set status = 'pending';
update public.access_requests set status = 'approved' where email = 'ben@example.com';
select is((select title from n where user_id = '00000000-0000-0000-0000-0000000000b1' and kind = 'account_approved'), 'Your account is approved',
  'people hear when they''re approved');
insert into public.enrolments (id, user_id, program, plan) values
  ('00000000-0000-0000-0000-0000000000e4', '00000000-0000-0000-0000-0000000000b1', '200HR', 'full');
select is((select count(*)::int from n where kind = 'enrolment_request'), 1, 'admins hear about an enrolment request');
update public.enrolments set status = 'approved' where id = '00000000-0000-0000-0000-0000000000e4';
select is((select href from n where user_id = '00000000-0000-0000-0000-0000000000b1' and kind = 'enrolment_approved'), '/app/enrol',
  'the student hears when they''re approved');
select public.stripe_sync_purchase('test-sync-secret', 'cs_1', '00000000-0000-0000-0000-0000000000b1', 'ytt_full',
  '00000000-0000-0000-0000-0000000000e4', null, 250000, 250000);
select is((select body from n where user_id = '00000000-0000-0000-0000-0000000000b1' and kind = 'payment_received'), '$2,500.00 · Teacher training tuition',
  'a payment is confirmed to the student');
select is((select body from n where kind = 'payment'), 'Ben paid $2,500.00 · Teacher training tuition', 'and reported to admins');

insert into public.live_classes (title, starts_at, access) values ('Morning flow', now() + interval '30 minutes', 'members');

-- What people can do with their own notifications.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select ok((select count(*) from public.notifications) > 0 and (select bool_and(user_id = '00000000-0000-0000-0000-0000000000a1') from public.notifications),
  'people see only their own');
update public.notifications set read_at = now();
select is((select count(*)::int from public.notifications where read_at is null), 0, 'they can mark them read');
select throws_ok($$ update public.notifications set title = 'hacked' $$, '42501', null, 'but not change them');
select throws_ok($$ insert into public.notifications (user_id, kind, title, href) values ((select auth.uid()), 'announcement', 'x', '/app') $$,
  '42501', null, 'or make their own');

-- Opened modules and classes starting soon arrive when they next look.
select is(public.sync_my_notifications(), 2, 'the bell picks up a module that opened and a class starting soon');
update public.notifications set dismissed_at = now();
select is(public.sync_my_notifications(), 0, 'and removing them doesn''t bring them back');

reset role;
select * from finish();
rollback;
