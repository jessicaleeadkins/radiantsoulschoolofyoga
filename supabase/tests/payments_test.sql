-- pgTAP tests for payments: prices, memberships and purchases are written only by the server's Stripe sync.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(13);

insert into private.app_secrets (name, value) values ('stripe_sync', 'test-sync-secret')
  on conflict (name) do update set value = excluded.value;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'ben@example.com'),
  ('00000000-0000-0000-0000-0000000000f1', 'jess@example.com');
update public.profiles set level = 'trainee', program = '200HR' where id = '00000000-0000-0000-0000-0000000000b1';
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000f1';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select membership_monthly_cents from public.payment_settings), 2500, 'everyone signed in can read the prices');
update public.payment_settings set membership_monthly_cents = 100;
select is((select membership_monthly_cents from public.payment_settings), 2500, 'but only admins change them');
select throws_ok($$ select public.stripe_sync_membership('wrong', '00000000-0000-0000-0000-0000000000a1', 'cus_1', 'sub_1', 'active', null) $$,
  '42501', null, 'the Stripe sync needs the server''s secret');

reset role;
set local role anon;
select lives_ok($$ select public.stripe_sync_membership('test-sync-secret', '00000000-0000-0000-0000-0000000000a1', 'cus_1', 'sub_1', 'active', '2027-01-15') $$,
  'with it, the server records a membership');
reset role;
select is((select level::text from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'), 'member', 'a free account becomes a member');
set local role anon;
select public.stripe_sync_membership('test-sync-secret', '00000000-0000-0000-0000-0000000000b1', 'cus_2', 'sub_2', 'active', '2027-01-15');
select public.stripe_sync_membership('test-sync-secret', '00000000-0000-0000-0000-0000000000a1', 'cus_1', 'sub_1', 'canceled', null);
reset role;
select is((select level::text from public.profiles where id = '00000000-0000-0000-0000-0000000000b1'), 'trainee', 'a trainee stays a trainee');
select is((select level::text from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'), 'free', 'a canceled membership goes back to free');

set local role anon;
select public.stripe_sync_purchase('test-sync-secret', 'cs_1', '00000000-0000-0000-0000-0000000000a1', 'class', null, 'live_stream', 1500, 1200);
select public.stripe_sync_purchase('test-sync-secret', 'cs_1', '00000000-0000-0000-0000-0000000000a1', 'class', null, 'live_stream', 1500, 1200);
reset role;
select is((select count(*)::int from public.purchases), 1, 'a purchase is recorded once, however often Stripe reports it');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.purchases), 1, 'people see their own purchases');
select is((select stripe_customer_id from public.memberships), 'cus_1', 'and their own membership');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*)::int from public.purchases), 0, 'but not anyone else''s');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select is((select scholarship_cents::int from public.payment_totals()), 1500, 'admins see what''s been raised for the scholarship');
update public.payment_settings set class_cents = 1400;
select is((select class_cents from public.payment_settings), 1400, 'and set the prices');
reset role;
select * from finish();
rollback;
