-- pgTAP tests for members and trainees: live classes and workshops included, in-person spots reserved free.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'ben@example.com'),
  ('00000000-0000-0000-0000-0000000000d1', 'dee@example.com');
update public.profiles set level = 'trainee' where id = '00000000-0000-0000-0000-0000000000b1';
update public.profiles set level = 'member' where id = '00000000-0000-0000-0000-0000000000d1';
insert into public.live_classes (id, title, starts_at, access, kind, in_person) values
  ('00000000-0000-0000-0000-00000000cc01', 'Slow flow', now() + interval '1 day', 'members', 'class', true),
  ('00000000-0000-0000-0000-00000000cc02', 'Backbend workshop', now() + interval '2 days', 'members', 'workshop', false);
insert into public.live_class_links (class_id, join_url) values
  ('00000000-0000-0000-0000-00000000cc01', 'https://zoom.us/j/1'),
  ('00000000-0000-0000-0000-00000000cc02', 'https://zoom.us/j/2');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*)::int from public.live_class_links), 2, 'trainees join classes and workshops');
insert into public.class_reservations (class_id, user_id) values ('00000000-0000-0000-0000-00000000cc01', '00000000-0000-0000-0000-0000000000b1');
select is((select count(*)::int from public.class_reservations), 1, 'and reserve an in-person spot without paying');
select throws_ok($$ insert into public.class_reservations (class_id, user_id) values
  ('00000000-0000-0000-0000-00000000cc02', '00000000-0000-0000-0000-0000000000b1') $$, '42501', null, 'only for classes held in person');
select throws_ok($$ insert into public.class_reservations (class_id, user_id) values
  ('00000000-0000-0000-0000-00000000cc01', '00000000-0000-0000-0000-0000000000d1') $$, '42501', null, 'and only for themselves');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select is((select count(*)::int from public.class_reservations), 0, 'nobody else sees someone''s spot');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.live_class_links), 0, 'free accounts still pay');
select throws_ok($$ insert into public.class_reservations (class_id, user_id) values
  ('00000000-0000-0000-0000-00000000cc01', '00000000-0000-0000-0000-0000000000a1') $$, '42501', null, 'and can''t reserve a free spot');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
delete from public.class_reservations where user_id = '00000000-0000-0000-0000-0000000000b1';
select is((select count(*)::int from public.class_reservations), 0, 'a spot can be given back');

reset role;
select * from finish();
rollback;
