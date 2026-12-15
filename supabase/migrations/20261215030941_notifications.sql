-- Tab badges ("what's new since you last looked") and each person's notification settings.

create type public.email_mode as enum ('instant', 'daily', 'off');

create table public.notification_settings (
  user_id uuid primary key references public.profiles on delete cascade,
  training boolean not null default true,
  library boolean not null default true,
  community boolean not null default true,
  email_mode public.email_mode not null default 'daily',
  updated_at timestamptz not null default now()
);
alter table public.notification_settings enable row level security;
create policy "notification settings: read own" on public.notification_settings
  for select to authenticated using (user_id = (select auth.uid()));
create policy "notification settings: create own" on public.notification_settings
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "notification settings: change own" on public.notification_settings
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- When each person last opened each tab.
create table public.seen_marks (
  user_id uuid not null references public.profiles on delete cascade,
  area text not null check (area in ('training', 'library', 'community')),
  seen_at timestamptz not null default now(),
  primary key (user_id, area)
);
alter table public.seen_marks enable row level security;
create policy "seen marks: read own" on public.seen_marks
  for select to authenticated using (user_id = (select auth.uid()));
create policy "seen marks: create own" on public.seen_marks
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "seen marks: change own" on public.seen_marks
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function public.mark_seen(p_area text)
returns void language sql security invoker set search_path = ''
as $$
  insert into public.seen_marks (user_id, area, seen_at) values ((select auth.uid()), p_area, now())
  on conflict (user_id, area) do update set seen_at = excluded.seen_at;
$$;

-- Counts for the tab badges. Runs as the caller, so it only counts what they can see.
create or replace function public.my_badges()
returns jsonb language plpgsql stable security invoker set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  joined timestamptz;
  s public.notification_settings;
  seen_t timestamptz;
  seen_l timestamptz;
  seen_c timestamptz;
  t int := 0;
  l int := 0;
  c int := 0;
begin
  if me is null then return '{}'::jsonb; end if;
  select coalesce(p.created_at, now()) into joined from public.profiles p where p.id = me;
  select * into s from public.notification_settings where user_id = me;
  select coalesce(max(seen_at) filter (where area = 'training'), joined),
         coalesce(max(seen_at) filter (where area = 'library'), joined),
         coalesce(max(seen_at) filter (where area = 'community'), joined)
    into seen_t, seen_l, seen_c
    from public.seen_marks where user_id = me;
  seen_t := coalesce(seen_t, joined);
  seen_l := coalesce(seen_l, joined);
  seen_c := coalesce(seen_c, joined);

  if coalesce(s.training, true) then
    -- Modules of your program that opened since you last looked, and work your teacher returned.
    select count(*) into t from public.modules m join public.profiles p on p.id = me
      where p.level = 'trainee' and m.program = p.program and m.opens_on is not null
        and m.opens_on <= public.school_today()
        and (m.opens_on::timestamp at time zone 'America/New_York') > seen_t;
    t := t + (select count(*) from public.submissions
      where user_id = me and status in ('passed', 'needs_revision') and reviewed_at > seen_t);
  end if;
  if coalesce(s.library, true) then
    select count(*) into l from public.library_classes where published and created_at > seen_l;
  end if;
  if coalesce(s.community, true) then
    select count(*) into c from public.announcements
      where published and created_at > seen_c and created_by is distinct from me;
    c := c + (select count(*) from public.forum_replies r join public.forum_posts p on p.id = r.post_id
      where p.author_id = me and r.author_id <> me and r.created_at > seen_c);
  end if;
  return jsonb_build_object('training', t, 'library', l, 'community', c);
end;
$$;

revoke execute on function public.mark_seen(text) from public, anon;
revoke execute on function public.my_badges() from public, anon;
grant execute on function public.mark_seen(text) to authenticated;
grant execute on function public.my_badges() to authenticated;

-- Everyone already here starts with no numbers.
insert into public.seen_marks (user_id, area, seen_at)
select p.id, a.area, now() from public.profiles p cross join (values ('training'), ('library'), ('community')) as a(area)
on conflict do nothing;
