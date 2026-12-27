-- pgTAP tests for role management: which sections each role sees, and custom roles.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'ben@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com'),
  ('00000000-0000-0000-0000-0000000000f1', 'jess@example.com');
update public.profiles set level = 'trainee' where id = '00000000-0000-0000-0000-0000000000b1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c1';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000f1';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is(public.my_sections(), array['classes','coach','community','library'], 'a free account sees classes, the Cue Coach (free practices), the library and community');
select is((select count(*)::int from public.access_roles where built_in), 6, 'everyone can read the roles');
select throws_ok($$ insert into public.access_roles (key, name) values ('c_sneaky', 'Sneaky') $$, '42501', null, 'students can''t add roles');
select throws_ok($$ update public.profiles set custom_role = 'trainee' where id = '00000000-0000-0000-0000-0000000000a1' $$,
  '42501', null, 'or give themselves one');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is(public.my_sections(), array['classes','coach','community','hours','library','training'], 'trainees see their training, hours, the library and the Cue Coach');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select ok('teach_curriculum' = any(public.my_sections()) and 'library' = any(public.my_sections()), 'teachers see their teaching sections and the library');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
delete from public.section_access where role_key = 'admin';
select is(array_length(public.my_sections(), 1), 9, 'admins always see everything');
insert into public.access_roles (key, name) values ('c_assist', 'Assistant teacher');
insert into public.section_access (role_key, section) values ('c_assist', 'teach_review'), ('c_assist', 'community');
update public.profiles set custom_role = 'c_assist' where id = '00000000-0000-0000-0000-0000000000c1';
delete from public.section_access where role_key = 'free' and section = 'library';
select is((select count(*)::int from public.profiles where custom_role = 'c_assist'), 1, 'an admin puts someone in a custom role');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select is(public.my_sections(), array['community','teach_review'], 'a custom role decides what they see');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is(public.my_sections(), array['classes','coach','community'], 'switching a section off for a role takes it away');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
delete from public.access_roles where key = 'c_assist';
reset role;
select is((select custom_role from public.profiles where id = '00000000-0000-0000-0000-0000000000c1'), null, 'deleting a role puts its people back on their account''s role');
select throws_ok($$ delete from public.access_roles where key = 'member' $$, 'P0001', null, 'built-in roles stay');

select * from finish();
rollback;
