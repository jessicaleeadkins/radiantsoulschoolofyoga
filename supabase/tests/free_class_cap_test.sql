-- pgTAP tests for the monthly limit on free community classes for free accounts.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(16);

update public.payment_settings set free_classes_per_month = 2;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000d1', 'dee@example.com');
update public.profiles set membership_comp = true where id = '00000000-0000-0000-0000-0000000000d1';
-- Three free classes this month window (all in the same Eastern month), one the next month, one members' class.
insert into public.live_classes (id, title, starts_at, access, kind, in_person) values
  ('00000000-0000-0000-0000-00000000fc01', 'Free one', date_trunc('month', now() at time zone 'America/New_York') + interval '40 days 10 hours', 'free', 'class', true),
  ('00000000-0000-0000-0000-00000000fc02', 'Free two', date_trunc('month', now() at time zone 'America/New_York') + interval '41 days 10 hours', 'free', 'class', false),
  ('00000000-0000-0000-0000-00000000fc03', 'Free three', date_trunc('month', now() at time zone 'America/New_York') + interval '42 days 10 hours', 'free', 'class', true),
  ('00000000-0000-0000-0000-00000000fc04', 'Free next month', date_trunc('month', now() at time zone 'America/New_York') + interval '75 days 10 hours', 'free', 'class', false),
  ('00000000-0000-0000-0000-00000000fc05', 'Members', date_trunc('month', now() at time zone 'America/New_York') + interval '40 days 12 hours', 'members', 'class', false);
insert into public.live_class_links (class_id, join_url)
  select id, 'https://zoom.us/j/' || right(id::text, 2) from public.live_classes where id::text like '%fc0%';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.live_class_links), 0, 'a free account sees no stream links before taking a class');
select is(jsonb_array_length(public.my_free_classes() -> 'streams'), 4, 'but knows which free classes have a live stream');
select is(public.free_class_status('00000000-0000-0000-0000-00000000fc01'), 'open', 'a free class is open to take');
select is(public.free_class_status('00000000-0000-0000-0000-00000000fc05'), 'not_free', 'a members'' class is not a free class');
select throws_ok($$ insert into public.class_reservations (class_id, user_id) values
  ('00000000-0000-0000-0000-00000000fc01', '00000000-0000-0000-0000-0000000000a1') $$, '42501', null, 'a spot needs the class taken first');

select is(public.claim_free_class('00000000-0000-0000-0000-00000000fc01'), 'claimed', 'taking the first free class');
insert into public.class_reservations (class_id, user_id) values ('00000000-0000-0000-0000-00000000fc01', '00000000-0000-0000-0000-0000000000a1');
select is((select count(*)::int from public.class_reservations), 1, 'then the spot saves');
select is(public.claim_free_class('00000000-0000-0000-0000-00000000fc02'), 'claimed', 'the second');
select is((select count(*)::int from public.live_class_links), 2, 'and their stream links open');
select is(public.claim_free_class('00000000-0000-0000-0000-00000000fc03'), 'limit', 'the third that month is over the limit');
select is(public.claim_free_class('00000000-0000-0000-0000-00000000fc01'), 'claimed', 'a class already taken stays theirs');
select is(public.claim_free_class('00000000-0000-0000-0000-00000000fc04'), 'claimed', 'next month starts fresh');

select public.release_free_class('00000000-0000-0000-0000-00000000fc01');
select is(public.claim_free_class('00000000-0000-0000-0000-00000000fc03'), 'claimed', 'giving one back before it starts frees a place');

select throws_ok($$ insert into public.free_class_claims (user_id, class_id, month) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000fc02', '2000-01-01') $$, '42501', null,
  'claims are made only through claim_free_class');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select is(public.free_class_status('00000000-0000-0000-0000-00000000fc03'), 'included', 'members never use up free classes');
select is((select count(*)::int from public.live_class_links), 5, 'and join every class');

reset role;
select * from finish();
rollback;
