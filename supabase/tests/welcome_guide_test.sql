-- pgTAP tests: each person keeps their own place in the welcome guide.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(4);

insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com');
select is((select welcome_seen_at from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'), null, 'a new account has not seen the welcome tour');
select is((select guide_done from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'), '{}'::text[], 'and has ticked nothing by hand');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select lives_ok($$ update public.profiles set welcome_seen_at = now(), whats_new_seen = '2026-12-menu', guide_done = array['library'], guide_hidden = true
  where id = '00000000-0000-0000-0000-0000000000a1' $$, 'people can record their own guide progress');
reset role;
select is((select guide_done from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'), array['library'], 'and it is kept');

select * from finish();
rollback;
