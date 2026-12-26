-- pgTAP tests for the funnel: free community classes, streaks, favorites, training interest, invitations,
-- the members' tuition discount and the Teacher membership.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(17);

insert into private.app_secrets (name, value) values ('stripe_sync', 'test-sync-secret')
  on conflict (name) do update set value = excluded.value;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'fay@example.com'),
  ('00000000-0000-0000-0000-0000000000a2', 'mo@example.com'),
  ('00000000-0000-0000-0000-0000000000a3', 'tia@example.com'),
  ('00000000-0000-0000-0000-0000000000a4', 'jess@example.com');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000a4';
update public.profiles set level = 'trainee', program = '200HR' where id = '00000000-0000-0000-0000-0000000000a3';
update public.payment_settings set ytt200_full_cents = 200000, ytt200_early_on = false, special_on = false, member_ytt_percent = 15;

-- A free community class, in person, happening now; a members' class; eight past classes.
insert into public.live_classes (id, title, starts_at, duration_minutes, access, in_person, published) values
  ('00000000-0000-0000-0000-0000000fc001', 'Community flow', now() - interval '10 minutes', 60, 'free', true, true),
  ('00000000-0000-0000-0000-0000000fc002', 'Members flow', now() + interval '2 days', 60, 'members', true, true);
insert into public.live_classes (id, title, starts_at, duration_minutes, access, in_person, published)
  select ('00000000-0000-0000-0000-0000000fd00' || g)::uuid, 'Past class ' || g, now() - make_interval(days => g * 7), 60, 'members', true, true
  from generate_series(1, 8) g;

insert into public.library_classes (id, title, url, published) values ('00000000-0000-0000-0000-0000000fb001', 'Yin', 'https://youtu.be/x', true);

-- Mo becomes a member through Stripe.
select public.stripe_sync_membership('test-sync-secret', '00000000-0000-0000-0000-0000000000a2', 'cus_m', 'sub_m', 'active', null);
select is((select plan from public.memberships where user_id = '00000000-0000-0000-0000-0000000000a2'), 'member', 'a membership is the $25 plan unless it says otherwise');
select public.stripe_sync_membership('test-sync-secret', '00000000-0000-0000-0000-0000000000a2', 'cus_m', 'sub_m', 'active', null, 'teacher');
select is((select plan from public.memberships where user_id = '00000000-0000-0000-0000-0000000000a2'), 'teacher', 'the Teacher membership is recorded');
select ok((select started_at from public.memberships where user_id = '00000000-0000-0000-0000-0000000000a2') is not null, 'with when it started');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select public.claim_free_class('00000000-0000-0000-0000-0000000fc001');
select lives_ok($$ insert into public.class_reservations (class_id, user_id) values ('00000000-0000-0000-0000-0000000fc001', '00000000-0000-0000-0000-0000000000f1') $$,
  'a free account saves an in-person spot at a free community class');
select throws_ok($$ insert into public.class_reservations (class_id, user_id) values ('00000000-0000-0000-0000-0000000fc002', '00000000-0000-0000-0000-0000000000f1') $$,
  '42501', null, 'but not at a members'' class');
select throws_ok($$ insert into public.class_attendance (class_id, user_id) values ('00000000-0000-0000-0000-0000000fc002', '00000000-0000-0000-0000-0000000000f1') $$,
  '42501', null, 'joining is recorded only around class time');
select is((public.my_practice() ->> 'classes')::int, 1, 'a spot at a class that has started counts as a class taken');
select is((select count(*)::int from public.notifications where kind = 'membership_invite'), 0, 'no invitation before looking');
select public.sync_my_notifications();
select is((select count(*)::int from public.notifications where kind = 'membership_invite'), 1, 'after a first class, a free account is invited to join');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
insert into public.class_reservations (class_id, user_id) select id, '00000000-0000-0000-0000-0000000000a2' from public.live_classes where title like 'Past class%';
select is((jsonb_array_length(public.my_practice() -> 'weeks')), 8, 'eight classes in eight different weeks');
select public.sync_my_notifications();
select is((select count(*)::int from public.notifications where kind = 'ytt_invite'), 1, 'a member with 8 classes is invited to teacher training');
select ok((select body from public.notifications where kind = 'ytt_invite') like '%save 15%%', 'with the members'' discount');
insert into public.library_favorites (user_id, class_id) values ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000fb001');
select is((select count(*)::int from public.library_favorites), 1, 'members favorite library classes');
insert into public.ytt_interest (user_id) values ('00000000-0000-0000-0000-0000000000a2');
insert into public.enrolments (id, user_id, program, plan) values ('00000000-0000-0000-0000-0000000fe001', '00000000-0000-0000-0000-0000000000a2', '200HR', 'deposit');
select is((select total_cents from public.enrolments where id = '00000000-0000-0000-0000-0000000fe001'), 170000, 'members save 15% on tuition');
select is((select discount_note from public.enrolments where id = '00000000-0000-0000-0000-0000000fe001'), 'Members'' discount', 'and the reason is noted');

reset role;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a4","role":"authenticated"}';
select is((select count(*)::int from public.notifications where kind = 'ytt_interest' and user_id = '00000000-0000-0000-0000-0000000000a4'), 1,
  'staff hear when someone asks about teacher training');
update public.profiles set level = 'alumni' where id = '00000000-0000-0000-0000-0000000000a3';
select is((select count(*)::int from public.notifications where kind = 'invite_300' and user_id = '00000000-0000-0000-0000-0000000000a3'), 1,
  '200-hour graduates are invited to the 300-hour training');

select * from finish();
rollback;
