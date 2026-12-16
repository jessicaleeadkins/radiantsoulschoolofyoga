-- pgTAP tests for the Reading library: each training's readings, for its students and graduates.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000001a1', 'two@example.com'),
  ('00000000-0000-0000-0000-0000000001a2', 'three@example.com'),
  ('00000000-0000-0000-0000-0000000001a3', 'member@example.com'),
  ('00000000-0000-0000-0000-0000000001a4', 'teach@example.com');
update public.profiles set level = 'trainee', program = '200HR' where id = '00000000-0000-0000-0000-0000000001a1';
update public.profiles set level = 'alumni', program = '300HR' where id = '00000000-0000-0000-0000-0000000001a2';
update public.profiles set level = 'member' where id = '00000000-0000-0000-0000-0000000001a3';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000001a4';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000001a4","role":"authenticated"}';
insert into public.readings (title, kind, programs) values
  ('Radiance student manual', 'manual', '{200HR}'),
  ('Embodiment student manual', 'manual', '{300HR}'),
  ('Light on Yoga', 'required', '{200HR,300HR}');
insert into public.readings (title, programs, published) values ('Draft list', '{200HR}', false);
select is((select count(*)::int from public.readings), 4, 'teachers see every reading, drafts too');
select throws_ok($$ insert into public.readings (title, url) values ('Bad link', 'javascript:alert(1)') $$, '23514', null, 'links must be web links');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000001a1","role":"authenticated"}';
select is((select array_agg(title order by title) from public.readings), array['Light on Yoga', 'Radiance student manual'],
  '200-hour students see their training''s published readings');
select throws_ok($$ insert into public.readings (title) values ('Mine') $$, '42501', null, 'and can''t add readings');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000001a2","role":"authenticated"}';
select is((select count(*)::int from public.readings), 3, '300-hour graduates see both trainings'' readings');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000001a3","role":"authenticated"}';
select is((select count(*)::int from public.readings), 0, 'members don''t see the reading library');

select lives_ok($$ update public.profiles set menu_tabs = array['reading', 'community'] where id = '00000000-0000-0000-0000-0000000001a3' $$,
  'Reading can be pinned to the menu');
select throws_ok($$ update public.profiles set menu_tabs = array['books'] where id = '00000000-0000-0000-0000-0000000001a3' $$,
  '23514', null, 'but only places the app has');

select * from finish();
rollback;
