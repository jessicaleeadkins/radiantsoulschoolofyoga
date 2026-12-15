-- pgTAP tests for module descriptions: teachers write them, students read them.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(3);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000c1', 'tess@example.com');
update public.profiles set level = 'trainee', program = '200HR' where id = '00000000-0000-0000-0000-0000000000a1';
update public.profiles set role = 'teacher' where id = '00000000-0000-0000-0000-0000000000c1';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
update public.modules set description = 'Where the path begins.' where program = '200HR' and number = 1;
select is((select description from public.modules where program = '200HR' and number = 1), 'Where the path begins.', 'a teacher can write a module description');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select description from public.modules where program = '200HR' and number = 1), 'Where the path begins.', 'a student reads it');
update public.modules set description = 'changed' where program = '200HR' and number = 1;
reset role;
select is((select description from public.modules where program = '200HR' and number = 1), 'Where the path begins.', 'a student cannot change it');
select * from finish();
rollback;
