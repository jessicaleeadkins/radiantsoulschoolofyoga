-- pgTAP tests for the community forum: spaces, private questions, replies and moderation.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'fay@example.com'),
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000a2', 'ari@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com');
update public.profiles set full_name = 'Fay Free' where id = '00000000-0000-0000-0000-0000000000f1';
update public.profiles set full_name = 'Ana Trainee', level = 'trainee', program = '200HR' where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set level = 'alumni', program = '200HR' where id = '00000000-0000-0000-0000-0000000000a2';
update public.profiles set role = 'teacher', full_name = 'Tess Teacher' where id = '00000000-0000-0000-0000-0000000000c1';

set local role authenticated;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
insert into public.forum_posts (id, space, title, body) values
  ('00000000-0000-0000-0000-00000000e001', 'school', 'Sutra 1.2 question', 'What does citta mean?'),
  ('00000000-0000-0000-0000-00000000e002', 'everyone', 'Favorite props?', 'Blocks or bolsters?');
insert into public.forum_posts (id, space, title, body, private) values
  ('00000000-0000-0000-0000-00000000e003', 'school', 'Private', 'I need to pause my training', true);
select is((select author_name from public.forum_posts where id = '00000000-0000-0000-0000-00000000e001'), 'Ana', 'posts carry the author''s first name');
select throws_ok($$ insert into public.forum_posts (space, title, body, pinned) values ('everyone', 'x', 'y', true) $$,
  '42501', null, 'a student cannot pin');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select results_eq($$ select title from public.forum_posts $$, $$ values ('Favorite props?') $$, 'a free account sees only the everyone space');
select throws_ok($$ insert into public.forum_posts (space, title, body) values ('school', 'x', 'y') $$,
  '42501', null, 'a free account cannot post in the school space');
select lives_ok($$ insert into public.forum_replies (post_id, body) values ('00000000-0000-0000-0000-00000000e002', 'Bolsters!') $$,
  'a free account can reply in the everyone space');
select throws_ok($$ insert into public.forum_replies (post_id, body) values ('00000000-0000-0000-0000-00000000e001', 'hi') $$,
  '42501', null, 'a free account cannot reply to a school post');
select throws_ok($$ insert into public.forum_posts (author_id, space, title, body) values ('00000000-0000-0000-0000-0000000000a1', 'everyone', 'x', 'y') $$,
  '42501', null, 'nobody can post as someone else');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
select is((select count(*)::int from public.forum_posts), 2, 'alumni see the school space but not someone else''s private question');
with d as (delete from public.forum_posts where id = '00000000-0000-0000-0000-00000000e001' returning 1)
select is((select count(*)::int from d), 0, 'a student cannot delete someone else''s post');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select is((select count(*)::int from public.forum_posts), 3, 'teachers see private questions');
select lives_ok($$ update public.forum_posts set pinned = true where id = '00000000-0000-0000-0000-00000000e001' $$, 'teachers can pin');
select lives_ok($$ insert into public.forum_replies (post_id, body) values ('00000000-0000-0000-0000-00000000e003', 'Let''s talk this week.') $$,
  'teachers can answer a private question');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.forum_replies where post_id = '00000000-0000-0000-0000-00000000e003'), 1,
  'the asker sees the answer to their private question');
select is((select reply_count from public.forum_posts where id = '00000000-0000-0000-0000-00000000e002'), 1, 'posts keep a reply count');

reset role;
select * from finish();
rollback;
