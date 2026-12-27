-- pgTAP tests for announcements (by audience) and live-class links (by access).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(10);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'fay@example.com'),
  ('00000000-0000-0000-0000-0000000000e1', 'mia@example.com'),
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com');
update public.profiles set level = 'member' where id = '00000000-0000-0000-0000-0000000000e1';
update public.profiles set level = 'trainee', program = '200HR' where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c1';

insert into public.announcements (title, body, audience) values
  ('Hello all', 'Welcome', 'everyone'),
  ('Members only', 'New classes', 'members'),
  ('Trainees only', 'Module 3 opens', 'trainees');
insert into public.announcements (title, body, audience, published) values ('Draft', 'x', 'everyone', false);

insert into public.live_classes (id, title, starts_at, access) values
  ('00000000-0000-0000-0000-00000000d001', 'Free flow', now() + interval '1 day', 'free'),
  ('00000000-0000-0000-0000-00000000d002', 'Member flow', now() + interval '2 days', 'members');
insert into public.live_class_links (class_id, join_url) values
  ('00000000-0000-0000-0000-00000000d001', 'https://zoom.us/j/1'),
  ('00000000-0000-0000-0000-00000000d002', 'https://zoom.us/j/2');

set local role authenticated;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select results_eq($$ select title from public.announcements $$, $$ values ('Hello all') $$, 'a free account sees only everyone-announcements');
select is((select count(*)::int from public.live_classes), 2, 'a free account sees the whole live schedule');
select public.claim_free_class('00000000-0000-0000-0000-00000000d001');
select results_eq($$ select join_url from public.live_class_links $$, $$ values ('https://zoom.us/j/1') $$,
  'a free account gets only the link of the free class it took');
select throws_ok($$ insert into public.announcements (title, body) values ('x', 'y') $$, '42501', null, 'a student cannot post announcements');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select is((select count(*)::int from public.announcements), 2, 'a member sees everyone and member announcements');
select is((select count(*)::int from public.live_class_links), 2, 'a member gets every class link');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.announcements), 3, 'a trainee sees all three audiences');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select is((select count(*)::int from public.announcements), 4, 'staff see drafts too');
select lives_ok($$ insert into public.announcements (title, body, audience) values ('Staff post', 'Hi', 'members') $$, 'staff can post');
select lives_ok($$ update public.live_classes set recording_class_id = null where id = '00000000-0000-0000-0000-00000000d001' $$,
  'staff can update a live class');

select * from finish();
rollback;
