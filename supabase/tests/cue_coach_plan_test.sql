-- pgTAP tests for the Cue Coach plan: it opens the Coach only, not the membership's perks.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(9);

insert into private.app_secrets (name, value) values ('stripe_sync', 'test-sync-secret')
  on conflict (name) do update set value = excluded.value;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000c1', 'coachonly@example.com'),
  ('00000000-0000-0000-0000-0000000000c2', 'member@example.com');

select public.stripe_sync_membership('test-sync-secret', '00000000-0000-0000-0000-0000000000c1', 'cus_c1', 'sub_c1', 'active', now() + interval '30 days', 'coach');
select public.stripe_sync_membership('test-sync-secret', '00000000-0000-0000-0000-0000000000c2', 'cus_c2', 'sub_c2', 'active', now() + interval '30 days', 'member');

select is((select plan from public.memberships where user_id = '00000000-0000-0000-0000-0000000000c1'), 'coach', 'the Cue Coach plan is kept');
select is((select level::text from public.profiles where id = '00000000-0000-0000-0000-0000000000c1'), 'free', 'Cue Coach alone doesn''t give member perks');
select is((select level::text from public.profiles where id = '00000000-0000-0000-0000-0000000000c2'), 'member', 'the membership still does');
select is((select coach_monthly_cents from public.payment_settings limit 1), 1499, 'Cue Coach is $14.99 a month');
select is((select coach_yearly_cents from public.payment_settings limit 1), 11900, 'or $119 a year');

set local role anon;
select is((select monthly_cents from public.cue_coach_prices()), 1499, 'visitors can see the Cue Coach price');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select ok('coach' = any (public.my_sections()), 'free accounts see the Coach');
select ok(not public.has_membership(), 'and a Cue Coach subscriber isn''t a member');
reset role;

-- Ending the membership while on Cue Coach: switching plans keeps the level right.
select public.stripe_sync_membership('test-sync-secret', '00000000-0000-0000-0000-0000000000c2', 'cus_c2', 'sub_c3', 'active', now() + interval '30 days', 'coach');
select is((select level::text from public.profiles where id = '00000000-0000-0000-0000-0000000000c2'), 'free', 'moving from the membership to Cue Coach ends member perks');

select * from finish();
rollback;
