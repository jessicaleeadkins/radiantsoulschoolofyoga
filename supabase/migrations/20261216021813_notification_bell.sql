-- The notification bell: one list per person, like Facebook. Opened ones stay, greyed, until removed.
-- Database triggers write them, so nobody can make their own; module openings and classes starting
-- soon are added when the person next looks (sync_my_notifications).

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in (
    'module_opened', 'work_returned', 'announcement', 'forum_reply', 'forum_post', 'library_video', 'class_starting',
    'account_approved', 'enrolment_approved', 'payment_received', 'membership_active', 'membership_ended',
    'review_essay', 'review_hours', 'signup_request', 'enrolment_request', 'payment', 'membership_new', 'membership_cancelled'
  )),
  title text not null,
  body text,
  href text not null default '/app',
  dedupe_key text not null,
  read_at timestamptz,
  -- Removed with the ×: hidden, and kept so the same news isn't added again.
  dismissed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user_idx on public.notifications (user_id, created_at desc) where dismissed_at is null;

alter table public.notifications enable row level security;
create policy "notifications: read your own" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: mark your own" on public.notifications
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "active accounts only" on public.notifications as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));
revoke insert, update, delete on public.notifications from public, authenticated, anon;
grant update (read_at, dismissed_at) on public.notifications to authenticated;

-- Whatever the grants say, a notification's words and target never change after it's written.
create or replace function public.keep_notification_text()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.user_id is distinct from old.user_id or new.kind is distinct from old.kind or new.title is distinct from old.title
    or new.body is distinct from old.body or new.href is distinct from old.href or new.dedupe_key is distinct from old.dedupe_key
    or new.created_at is distinct from old.created_at then
    raise exception 'notifications can only be marked read or removed' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger notifications_keep_text before update on public.notifications
  for each row execute function public.keep_notification_text();

create schema if not exists private;

-- Adds one notification, unless that person turned the kind off in Settings or their account is off.
create or replace function private.notify(p_user uuid, p_kind text, p_title text, p_body text, p_href text, p_key text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  s public.notification_settings;
  area text;
begin
  if p_user is null then return; end if;
  if exists (select 1 from public.profiles where id = p_user and disabled_at is not null) then return; end if;
  area := case
    when p_kind in ('module_opened', 'work_returned') then 'training'
    when p_kind in ('announcement', 'forum_reply', 'forum_post') then 'community'
    when p_kind in ('library_video', 'class_starting') then 'library'
  end;
  if area is not null then
    select * into s from public.notification_settings where user_id = p_user;
    if s.user_id is not null and (
      (area = 'training' and not s.training) or (area = 'community' and not s.community) or (area = 'library' and not s.library)
    ) then
      return;
    end if;
  end if;
  insert into public.notifications (user_id, kind, title, body, href, dedupe_key)
    values (p_user, p_kind, p_title, p_body, p_href, p_key)
  on conflict (user_id, dedupe_key) do nothing;
end;
$$;

create or replace function private.staff_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$ select id from public.profiles where role in ('teacher', 'admin') and disabled_at is null $$;

create or replace function private.admin_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$ select id from public.profiles where role = 'admin' and disabled_at is null $$;

create or replace function private.name_of(p_user uuid)
returns text language sql stable security definer set search_path = ''
as $$ select coalesce(nullif(trim(full_name), ''), split_part(email, '@', 1), 'Someone') from public.profiles where id = p_user $$;

create or replace function private.money(p_cents int)
returns text language sql immutable set search_path = ''
as $$ select '$' || to_char(p_cents / 100.0, 'FM999,999,990.00') $$;

-- Essays: teachers hear about new ones; the student hears when one comes back.
create or replace function private.notify_submission()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare what text;
begin
  select title into what from public.assignments where id = new.assignment_id;
  if tg_op = 'INSERT' then
    perform private.notify(s, 'review_essay', 'New essay to review', private.name_of(new.user_id) || ' · ' || coalesce(what, 'an assignment'),
      '/teach/review', 'essay:' || new.id)
    from private.staff_ids() s where s <> new.user_id;
  elsif new.status is distinct from old.status and new.status in ('passed', 'needs_revision') then
    perform private.notify(new.user_id, 'work_returned',
      case when new.status = 'passed' then 'Your essay passed' else 'Your essay has feedback' end,
      what, '/app/training/assignment/' || new.assignment_id, 'returned:' || new.id || ':' || new.status);
  end if;
  return null;
end;
$$;
create trigger submissions_notify after insert or update of status on public.submissions
  for each row execute function private.notify_submission();

-- Hours: teachers hear once a day per student.
create or replace function private.notify_hours()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'pending' then
    perform private.notify(s, 'review_hours', 'New hours to review', private.name_of(new.user_id) || ' logged hours',
      '/teach/hours', 'hours:' || new.user_id || ':' || public.school_today())
    from private.staff_ids() s where s <> new.user_id;
  end if;
  return null;
end;
$$;
create trigger practice_logs_notify after insert on public.practice_logs
  for each row execute function private.notify_hours();

-- Announcements reach their audience.
create or replace function private.notify_announcement()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.published and (tg_op = 'INSERT' or not old.published) then
    perform private.notify(p.id, 'announcement', 'New announcement', new.title, '/app/community/announcements', 'announcement:' || new.id)
    from public.profiles p
    where p.id is distinct from new.created_by and (
      new.audience = 'everyone'
      or p.role in ('teacher', 'admin')
      or (new.audience = 'members' and p.level in ('member', 'trainee', 'alumni'))
      or (new.audience = 'trainees' and p.level = 'trainee')
    );
  end if;
  return null;
end;
$$;
create trigger announcements_notify after insert or update of published on public.announcements
  for each row execute function private.notify_announcement();

-- Forum: teachers hear about new posts.
create or replace function private.notify_post()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform private.notify(s, 'forum_post', 'New post in Community', new.title, '/app/community/' || new.id, 'post:' || new.id)
  from private.staff_ids() s where s <> new.author_id;
  return null;
end;
$$;
create trigger forum_posts_notify after insert on public.forum_posts
  for each row execute function private.notify_post();

-- Replies: the post's author, others who replied, and teachers. Never the person replying.
create or replace function private.notify_reply()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  post public.forum_posts;
  who text := coalesce(nullif(trim(new.author_name), ''), private.name_of(new.author_id));
  r uuid;
begin
  select * into post from public.forum_posts where id = new.post_id;
  if post.id is null then return null; end if;
  for r in
    select distinct u from (
      select post.author_id as u
      union select author_id from public.forum_replies where post_id = post.id and id <> new.id
      union select s from private.staff_ids() s
    ) x where u is not null and u <> new.author_id
  loop
    perform private.notify(r, 'forum_reply',
      case when r = post.author_id then who || ' replied to your post' else who || ' also replied' end,
      post.title, '/app/community/' || post.id, 'reply:' || new.id);
  end loop;
  return null;
end;
$$;
create trigger forum_replies_notify after insert on public.forum_replies
  for each row execute function private.notify_reply();

-- New library videos reach everyone.
create or replace function private.notify_video()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.published and (tg_op = 'INSERT' or not old.published) then
    perform private.notify(p.id, 'library_video', 'New in the library', new.title, '/app/library', 'video:' || new.id)
    from public.profiles p where p.id is distinct from new.created_by;
  end if;
  return null;
end;
$$;
create trigger library_classes_notify after insert or update of published on public.library_classes
  for each row execute function private.notify_video();

-- Sign-ups: admins hear about new requests; people hear when they're approved.
create or replace function private.notify_access()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and new.status = 'pending' and new.source = 'request' then
    perform private.notify(a, 'signup_request', 'New sign-up waiting', coalesce(nullif(trim(new.full_name), ''), new.email) || ' asked to join',
      '/teach/users', 'signup:' || new.email || ':' || extract(epoch from new.created_at)::bigint)
    from private.admin_ids() a;
  elsif tg_op = 'UPDATE' and new.status = 'approved' and old.status is distinct from 'approved' then
    perform private.notify(p.id, 'account_approved', 'Your account is approved', 'Welcome to Radiant Soul School of Yoga.', '/app', 'approved')
    from public.profiles p where lower(p.email) = new.email;
  end if;
  return null;
end;
$$;
create trigger access_requests_notify after insert or update of status on public.access_requests
  for each row execute function private.notify_access();

-- Enrolment: admins hear about requests; the student hears when they're approved.
create or replace function private.notify_enrolment()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.notify(a, 'enrolment_request', 'New enrolment request', private.name_of(new.user_id) || ' · ' || new.program || ' training',
      '/teach/users/' || new.user_id || '/manage', 'enrol:' || new.id)
    from private.admin_ids() a;
  elsif new.status = 'approved' and old.status is distinct from 'approved' then
    perform private.notify(new.user_id, 'enrolment_approved', 'You''re approved for the ' || new.program || ' training',
      'Choose how to pay to save your spot.', '/app/enrol', 'enrol-approved:' || new.id);
  end if;
  return null;
end;
$$;
create trigger enrolments_notify after insert or update of status on public.enrolments
  for each row execute function private.notify_enrolment();

-- Payments: a receipt for the buyer, and a note for admins.
create or replace function private.notify_purchase()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  label text := case new.kind
    when 'class' then 'Live class' when 'workshop' then 'Workshop' when 'library' then 'Library video'
    when 'membership' then 'Membership' else 'Teacher training tuition' end;
  dest text := case
    when new.kind in ('class', 'workshop') then '/app/classes' when new.kind = 'library' then '/app/library'
    when new.kind = 'membership' then '/app/settings' else '/app/enrol' end;
begin
  if new.amount_cents <= 0 or new.user_id is null then return null; end if;
  perform private.notify(new.user_id, 'payment_received', 'Payment received', private.money(new.amount_cents) || ' · ' || label, dest, 'paid:' || new.id);
  perform private.notify(a, 'payment', 'New payment', private.name_of(new.user_id) || ' paid ' || private.money(new.amount_cents) || ' · ' || label,
    '/teach/payments', 'payment:' || new.id)
  from private.admin_ids() a;
  return null;
end;
$$;
create trigger purchases_notify after insert on public.purchases
  for each row execute function private.notify_purchase();

-- Memberships starting and ending.
create or replace function private.notify_membership()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  was boolean := tg_op = 'UPDATE' and old.status in ('active', 'trialing', 'past_due');
  now_live boolean := new.status in ('active', 'trialing', 'past_due');
  sub text := coalesce(new.stripe_subscription_id, 'none');
begin
  if now_live and not was then
    perform private.notify(new.user_id, 'membership_active', 'Your membership is active', 'Live classes and workshops are included.', '/app/classes', 'member-on:' || sub);
    perform private.notify(a, 'membership_new', 'New member', private.name_of(new.user_id) || ' started a membership', '/teach/payments', 'member-new:' || new.user_id || ':' || sub)
    from private.admin_ids() a;
  elsif was and not now_live and new.status is not null then
    perform private.notify(new.user_id, 'membership_ended', 'Your membership has ended', 'You can restart it any time in Settings.', '/app/settings#membership', 'member-off:' || sub);
    perform private.notify(a, 'membership_cancelled', 'Membership ended', private.name_of(new.user_id) || '''s membership ended', '/teach/payments', 'member-off:' || new.user_id || ':' || sub)
    from private.admin_ids() a;
  end if;
  return null;
end;
$$;
create trigger memberships_notify after insert or update of status on public.memberships
  for each row execute function private.notify_membership();

-- When someone looks at their bell: add modules that just opened for them and classes starting within
-- the hour, tidy away old removed ones, and return how many are unread.
create or replace function public.sync_my_notifications()
returns int language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  p public.profiles;
  joined date;
begin
  if me is null then return 0; end if;
  select * into p from public.profiles where id = me;
  if p.id is null then return 0; end if;
  joined := (p.created_at at time zone 'America/New_York')::date;

  if p.role = 'student' and p.level = 'trainee' then
    perform private.notify(me, 'module_opened', 'Module ' || m.number || ' is open', m.title, '/app/training/' || m.id, 'module:' || m.id)
    from public.module_dates_for(me) d join public.modules m on m.id = d.module_id
    where d.opens_on is not null and d.opens_on <= public.school_today()
      and d.opens_on >= greatest(public.school_today() - 14, joined);
  end if;

  perform private.notify(me, 'class_starting', c.title || ' starts soon',
    'Today at ' || to_char(c.starts_at at time zone 'America/New_York', 'FMHH12:MI am') || ' Eastern', '/app/classes', 'live:' || c.id)
  from public.live_classes c
  where c.published and c.starts_at > now() and c.starts_at <= now() + interval '60 minutes'
    and (c.access = 'free' or p.role in ('teacher', 'admin') or p.level in ('member', 'trainee', 'alumni')
      or exists (select 1 from public.purchases pu where pu.user_id = me and pu.item_id = c.id));

  delete from public.notifications where user_id = me and dismissed_at < now() - interval '90 days';
  return (select count(*)::int from public.notifications where user_id = me and read_at is null and dismissed_at is null);
end;
$$;
revoke all on function public.sync_my_notifications() from public, anon;
grant execute on function public.sync_my_notifications() to authenticated;
