-- pgTAP tests for turning accounts off and admin password resets.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(13);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com'),
  ('00000000-0000-0000-0000-0000000000f1', 'jess@example.com');
update public.profiles set level = 'trainee', program = '200HR' where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c1';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000f1';
insert into public.library_classes (title, url, access) values ('Flow', 'https://youtu.be/a', 'free');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select throws_ok($$ select public.set_account_active('00000000-0000-0000-0000-0000000000a1', false) $$, '42501', null,
  'only admins can turn an account off');
select throws_ok($$ update public.profiles set disabled_at = now() where id = '00000000-0000-0000-0000-0000000000a1' $$, '42501', null,
  'not even by editing the profile');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select lives_ok($$ select public.set_account_active('00000000-0000-0000-0000-0000000000a1', false) $$, 'an admin turns an account off');
select throws_ok($$ select public.set_account_active('00000000-0000-0000-0000-0000000000f1', false) $$, '22023', null,
  'but never their own');
reset role;
select ok((select banned_until is not null from auth.users where id = '00000000-0000-0000-0000-0000000000a1'), 'the login service refuses them too');
select is(public.sign_in_gate('ana@example.com'), 'off', 'and the sign-in page says the account is off');
set local role authenticated;

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.library_classes), 0, 'a turned-off account sees nothing');
select is((select disabled_at is not null from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'), true,
  'except its own profile, to be told why');
select throws_ok($$ insert into public.forum_posts (author_id, title, body) values ('00000000-0000-0000-0000-0000000000a1', 'Hi', 'Hi') $$,
  '42501', null, 'and it can''t write anything');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select lives_ok($$ select public.set_account_active('00000000-0000-0000-0000-0000000000a1', true) $$, 'an admin turns it back on');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.library_classes), 1, 'and everything is back');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select public.admin_set_password('00000000-0000-0000-0000-0000000000a1', 'temporary-lotus-1');
reset role;
select is((select encrypted_password = extensions.crypt('temporary-lotus-1', encrypted_password) from auth.users
  where id = '00000000-0000-0000-0000-0000000000a1'), true, 'an admin sets a temporary password');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select throws_ok($$ select public.admin_set_password('00000000-0000-0000-0000-0000000000a1', 'temporary-lotus-2') $$, '42501', null,
  'teachers can''t set passwords');
reset role;
select * from finish();
rollback;
