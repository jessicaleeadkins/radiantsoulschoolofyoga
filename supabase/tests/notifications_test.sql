-- pgTAP tests for tab badges and notification settings.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(10);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'ben@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com');
update public.profiles set level = 'trainee', program = '200HR', created_at = '2026-01-01' where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set level = 'trainee', program = '200HR', created_at = '2026-01-01' where id = '00000000-0000-0000-0000-0000000000b1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c1';
update public.modules set opens_on = '2026-01-10' where program = '200HR' and number = 1;
update public.modules set opens_on = '2025-12-01' where program = '300HR' and number = 1;

insert into public.library_classes (title, url, access, created_at) values
  ('Old flow', 'https://youtu.be/a', 'free', '2025-12-01'),
  ('New flow', 'https://youtu.be/b', 'free', '2026-02-01');
insert into public.announcements (title, body, audience, created_by, created_at) values
  ('Welcome', 'Hello', 'everyone', '00000000-0000-0000-0000-0000000000c1', '2026-02-01');
insert into public.forum_posts (id, author_id, title, body, created_at) values
  ('00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-0000000000a1', 'My question', 'Help?', '2026-02-01');
insert into public.forum_replies (post_id, author_id, body, created_at) values
  ('00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-0000000000b1', 'An answer', '2026-02-02'),
  ('00000000-0000-0000-0000-00000000aa01', '00000000-0000-0000-0000-0000000000a1', 'Thanks', '2026-02-03');
insert into public.assignments (id, module_id, title, kind, instructions, sort) values
  ('00000000-0000-0000-0000-00000000f001', (select id from public.modules where program = '200HR' and number = 1), 'Essay', 'essay', 'Write.', 1);
insert into public.submissions (assignment_id, user_id, body, request_id, status, reviewed_at) values
  ('00000000-0000-0000-0000-00000000f001', '00000000-0000-0000-0000-0000000000a1', 'Mine.', gen_random_uuid(), 'passed', '2026-02-05');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is(public.my_badges() ->> 'library', '1', 'library counts videos added since joining');
select is(public.my_badges() ->> 'training', '2', 'training counts a module opening and an assignment returned');
select is(public.my_badges() ->> 'community', '2', 'community counts announcements and replies from others to my posts');

select public.mark_seen('library');
select is(public.my_badges() ->> 'library', '0', 'opening the Library clears its number');
select is(public.my_badges() ->> 'training', '2', 'other tabs keep theirs');

insert into public.notification_settings (user_id, community) values ('00000000-0000-0000-0000-0000000000a1', false);
select is(public.my_badges() ->> 'community', '0', 'turning Community off hides its number');
select is((select email_mode::text from public.notification_settings), 'daily', 'email defaults to a daily summary');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*)::int from public.notification_settings), 0, 'nobody sees anyone else''s settings');
select is((select count(*)::int from public.seen_marks), 0, 'or anyone else''s seen marks');
select throws_ok($$ insert into public.notification_settings (user_id) values ('00000000-0000-0000-0000-0000000000a1') $$,
  '42501', null, 'or saves settings for someone else');
reset role;
select * from finish();
rollback;
