-- pgTAP tests for tuition pricing: early bird, specials and the pay-in-full discount, locked in when a student asks.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(9);

insert into private.app_secrets (name, value) values ('stripe_sync', 'test-sync-secret')
  on conflict (name) do update set value = excluded.value;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'ben@example.com'),
  ('00000000-0000-0000-0000-0000000000d1', 'dee@example.com');
update public.payment_settings set
  ytt200_full_cents = 300000, ytt200_deposit_cents = 50000, ytt200_plan_months = 10,
  ytt200_pif_off_cents = 20000,
  ytt200_early_on = true, ytt200_early_off_cents = 30000, ytt200_early_until = (now() at time zone 'America/New_York')::date + 7,
  ytt300_full_cents = 400000,
  special_on = true, special_name = 'Winter special', special_percent = 10, special_tuition = true;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
insert into public.enrolments (id, user_id, program, plan, total_cents, discount_note) values
  ('00000000-0000-0000-0000-00000000e001', '00000000-0000-0000-0000-0000000000a1', '200HR', 'full', 1, 'free!');
select is((select total_cents from public.enrolments where id = '00000000-0000-0000-0000-00000000e001'), 250000,
  'pay in full: the bigger of early bird ($300) and the special ($300 is 10%) wins once, then $200 off for paying in full');
select is((select discount_note from public.enrolments where id = '00000000-0000-0000-0000-00000000e001'), 'Early bird · Paying in full',
  'the student''s own numbers are ignored, and the reason is noted');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
insert into public.enrolments (id, user_id, program, plan) values
  ('00000000-0000-0000-0000-00000000e002', '00000000-0000-0000-0000-0000000000b1', '300HR', 'deposit');
select is((select total_cents from public.enrolments where id = '00000000-0000-0000-0000-00000000e002'), 360000,
  'a special with no end date takes its percent off tuition');
select is((select discount_note from public.enrolments where id = '00000000-0000-0000-0000-00000000e002'), 'Winter special', 'named by the special');

reset role;
update public.payment_settings set ytt200_early_until = (now() at time zone 'America/New_York')::date - 1, special_on = false;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
insert into public.enrolments (id, user_id, program, plan) values
  ('00000000-0000-0000-0000-00000000e003', '00000000-0000-0000-0000-0000000000d1', '200HR', 'plan');
select is((select total_cents from public.enrolments where id = '00000000-0000-0000-0000-00000000e003'), 300000,
  'after the early bird date, and with the special off, it''s full price (no pay-in-full discount on a plan)');
select is((select discount_note from public.enrolments where id = '00000000-0000-0000-0000-00000000e003'), null, 'with no note');
update public.enrolments set total_cents = 1 where id = '00000000-0000-0000-0000-00000000e003';
select is((select total_cents from public.enrolments where id = '00000000-0000-0000-0000-00000000e003'), 300000, 'students can''t change their price');

reset role;
select is((select total_cents from public.enrolments where id = '00000000-0000-0000-0000-00000000e001'), 250000,
  'a price already asked for stays when the offer ends');

-- A scholarship gift on top of tuition counts as a payment, but not toward the tuition owed.
update public.enrolments set status = 'approved' where id = '00000000-0000-0000-0000-00000000e001';
set local role anon;
set local request.jwt.claims = '';
select public.stripe_sync_purchase('test-sync-secret', 'cs_full', '00000000-0000-0000-0000-0000000000a1', 'ytt_full',
  '00000000-0000-0000-0000-00000000e001', null, 255000, 250000);
reset role;
select is((select paid_cents from public.enrolments where id = '00000000-0000-0000-0000-00000000e001'), 250000,
  'paid tuition leaves out the $50 gift');

select * from finish();
rollback;
