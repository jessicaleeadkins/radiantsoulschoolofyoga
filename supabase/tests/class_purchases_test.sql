-- pgTAP tests for buying single live classes, workshops and library videos.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(18);

insert into private.app_secrets (name, value) values ('stripe_sync', 'test-sync-secret')
  on conflict (name) do update set value = excluded.value;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@example.com'),
  ('00000000-0000-0000-0000-0000000000b1', 'ben@example.com'),
  ('00000000-0000-0000-0000-0000000000d1', 'dee@example.com');
update public.profiles set level = 'member' where id = '00000000-0000-0000-0000-0000000000d1';

insert into public.library_classes (id, title, url, access) values
  ('00000000-0000-0000-0000-00000000aa01', 'Recording', 'https://youtu.be/rec', 'members'),
  ('00000000-0000-0000-0000-00000000aa02', 'Yin flow', 'https://youtu.be/yin', 'members'),
  ('00000000-0000-0000-0000-00000000aa03', 'Free sampler', 'https://youtu.be/free', 'free'),
  ('00000000-0000-0000-0000-00000000aa04', 'Hip opener', 'https://youtu.be/hip', 'members');
insert into public.live_classes (id, title, starts_at, access, kind, recording_class_id) values
  ('00000000-0000-0000-0000-00000000cc01', 'Slow flow', now() + interval '1 day', 'members', 'class', '00000000-0000-0000-0000-00000000aa01'),
  ('00000000-0000-0000-0000-00000000cc02', 'Backbend workshop', now() + interval '2 days', 'members', 'workshop', null);
insert into public.live_class_links (class_id, join_url) values
  ('00000000-0000-0000-0000-00000000cc01', 'https://zoom.us/j/1'),
  ('00000000-0000-0000-0000-00000000cc02', 'https://zoom.us/j/2');

select public.stripe_sync_purchase('test-sync-secret', 'cs_a', '00000000-0000-0000-0000-0000000000a1', 'class',
  '00000000-0000-0000-0000-00000000cc01', 'live_stream', 1500, 1200);
select public.stripe_sync_purchase('test-sync-secret', 'cs_b', '00000000-0000-0000-0000-0000000000b1', 'library',
  '00000000-0000-0000-0000-00000000aa02', null, 1200, 1200);

select public.stripe_sync_purchase('test-sync-secret', 'cs_r', '00000000-0000-0000-0000-0000000000b1', 'library_rental',
  '00000000-0000-0000-0000-00000000aa04', null, 1200, 1200);
-- An old rental that has run out.
insert into public.purchases (stripe_session_id, user_id, kind, item_id, amount_cents, expires_at)
  values ('cs_old', '00000000-0000-0000-0000-0000000000a1', 'library_rental', '00000000-0000-0000-0000-00000000aa04', 1200, now() - interval '1 hour');
select ok((select expires_at between now() + interval '47 hours' and now() + interval '49 hours' from public.purchases where stripe_session_id = 'cs_r'),
  'a rental lasts 48 hours');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select is((select count(*)::int from public.library_classes where id = '00000000-0000-0000-0000-00000000aa03'), 1,
  'a free video plays on a free account');
select ok((select unlocked and watch_until is null from public.library_catalog() where id = '00000000-0000-0000-0000-00000000aa03'),
  'and the catalog shows it open');
select is((select count(*)::int from public.library_classes where id = '00000000-0000-0000-0000-00000000aa04'), 0,
  'a rental that ran out no longer plays');
select is((select array_agg(class_id::text) from public.live_class_links), array['00000000-0000-0000-0000-00000000cc01'],
  'buying a class gives its join link, and only that one');
select is((select count(*)::int from public.library_classes where id = '00000000-0000-0000-0000-00000000aa01'), 1,
  'and its recording afterward');
select is((select count(*)::int from public.library_classes where id = '00000000-0000-0000-0000-00000000aa02'), 0,
  'but not other members'' videos');
select is((select count(*)::int from public.library_catalog()), 4, 'everyone can see what the library offers');
select ok((select bool_and(not unlocked) from public.library_catalog() where id = '00000000-0000-0000-0000-00000000aa02'),
  'marked as locked until bought');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
select is((select count(*)::int from public.library_classes where id = '00000000-0000-0000-0000-00000000aa02'), 1,
  'buying a library video unlocks it');
select is((select count(*)::int from public.live_class_links), 0, 'a free account without purchases joins nothing');
select is((select count(*)::int from public.library_classes where id = '00000000-0000-0000-0000-00000000aa04'), 1, 'a rental plays while it lasts');
select ok((select unlocked and watch_until > now() from public.library_catalog() where id = '00000000-0000-0000-0000-00000000aa04'),
  'the catalog says until when');
select ok((select unlocked and watch_until is null from public.library_catalog() where id = '00000000-0000-0000-0000-00000000aa02'),
  'a video bought to keep has no end');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select is((select count(*)::int from public.live_class_links), 2, 'members join classes and workshops without paying');
select is((select count(*)::int from public.library_classes), 4, 'members see the whole library');
reset role;

-- Up to 5 free videos at once.
insert into public.library_classes (title, url, access)
  select 'Free ' || n, 'https://youtu.be/f' || n, 'free' from generate_series(1, 4) n;
select throws_ok($$ insert into public.library_classes (title, url, access) values ('Sixth', 'https://youtu.be/six', 'free') $$,
  '23514', null, 'a sixth free video is refused');
select throws_ok($$ update public.library_classes set access = 'free' where id = '00000000-0000-0000-0000-00000000aa02' $$,
  '23514', null, 'so is making another one free');
select * from finish();
rollback;
