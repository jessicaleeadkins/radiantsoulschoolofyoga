-- pgTAP tests: each person keeps their own menu, up to four known places after Home.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(5);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';

select lives_ok(
  $$update public.profiles set menu_tabs = array['coach', 'hours'] where id = '00000000-0000-0000-0000-0000000000a1'$$,
  'a student saves their own menu'
);
select is((select menu_tabs from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'), array['coach', 'hours'], 'in their order');
select throws_ok(
  $$update public.profiles set menu_tabs = array['coach', 'hours', 'training', 'classes', 'library'] where id = '00000000-0000-0000-0000-0000000000a1'$$,
  '23514', null, 'five places after Home is too many'
);
select throws_ok(
  $$update public.profiles set teach_menu_tabs = array['payments'] where id = '00000000-0000-0000-0000-0000000000a1'$$,
  '23514', null, 'only known places go in the teaching menu'
);
select lives_ok(
  $$update public.profiles set menu_tabs = null where id = '00000000-0000-0000-0000-0000000000a1'$$,
  'null brings back the usual menu'
);

select * from finish();
rollback;
