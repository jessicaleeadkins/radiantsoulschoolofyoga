-- pgTAP tests: essays default to a 3,000-word maximum, and teachers can set more.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(3);

insert into public.modules (id, program, number, title) values ('00000000-0000-0000-0000-0000000000e1', '200HR', 98, 'Test');
insert into public.assignments (id, module_id, title, kind) values
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000e1', 'Essay', 'essay'),
  ('00000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000e1', 'Reading', 'reading');
select is((select max_words from public.assignments where id = '00000000-0000-0000-0000-0000000000e2'), 3000, 'a new essay is capped at 3,000 words');
select is((select max_words from public.assignments where id = '00000000-0000-0000-0000-0000000000e3'), null, 'readings have no cap');
update public.assignments set max_words = 5000 where id = '00000000-0000-0000-0000-0000000000e2';
select is((select max_words from public.assignments where id = '00000000-0000-0000-0000-0000000000e2'), 5000, 'a teacher can allow more');

select * from finish();
rollback;
