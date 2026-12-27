-- Free accounts (and graduates without the membership) get a set number of free community classes a month,
-- live stream or in person. The month is the class's month, Eastern. After that, a free class can be bought
-- like any other class, or joined with the membership. Empty in the settings means no limit.

alter table public.payment_settings
  add column free_classes_per_month integer default 5
  check (free_classes_per_month is null or free_classes_per_month between 0 and 100);

-- Each free class a person has taken a place in: joined the live stream or saved a spot.
create table public.free_class_claims (
  user_id uuid not null references public.profiles on delete cascade,
  class_id uuid not null references public.live_classes on delete cascade,
  month date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, class_id)
);
create index free_class_claims_month_idx on public.free_class_claims (user_id, month);
create index free_class_claims_class_idx on public.free_class_claims (class_id);

alter table public.free_class_claims enable row level security;
-- Added and removed only through claim_free_class and release_free_class.
create policy "free class claims: own or staff read" on public.free_class_claims for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "active accounts only" on public.free_class_claims as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));
create policy "view as is read-only: insert" on public.free_class_claims as restrictive for insert to authenticated with check (not (select public.view_only()));
create policy "view as is read-only: update" on public.free_class_claims as restrictive for update to authenticated using (not (select public.view_only()));
create policy "view as is read-only: delete" on public.free_class_claims as restrictive for delete to authenticated using (not (select public.view_only()));

create or replace function private.class_month(p timestamptz)
returns date language sql stable set search_path = ''
as $$ select date_trunc('month', p at time zone 'America/New_York')::date; $$;

-- Free classes people already have a spot in, or joined, count toward their month.
insert into public.free_class_claims (user_id, class_id, month)
  select x.user_id, c.id, private.class_month(c.starts_at)
  from (
    select user_id, class_id from public.class_reservations
    union select user_id, class_id from public.class_attendance
  ) x
  join public.live_classes c on c.id = x.class_id and c.access = 'free'
  join public.profiles p on p.id = x.user_id
  where p.level in ('free', 'alumni') and p.role in ('member', 'student')
on conflict do nothing;

-- Where a free class stands for me:
--   'included'  member perks, staff, or I bought it
--   'claimed'   one of my free classes this month
--   'open'      I can take it as a free class
--   'limit'     I've used my free classes for that month
--   'not_free'  a members' class, 'not_found' no such published class
create or replace function public.free_class_status(p_class uuid)
returns text language plpgsql stable security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  c public.live_classes;
  cap integer;
  used integer;
begin
  select * into c from public.live_classes where id = p_class and published;
  if c.id is null or me is null then return 'not_found'; end if;
  if c.access <> 'free' then return 'not_free'; end if;
  if public.is_staff() or public.has_membership() or public.has_purchased(c.id) then return 'included'; end if;
  if exists (select 1 from public.free_class_claims f where f.user_id = me and f.class_id = c.id) then return 'claimed'; end if;
  select free_classes_per_month into cap from public.payment_settings limit 1;
  if cap is null then return 'open'; end if;
  select count(*) into used from public.free_class_claims f where f.user_id = me and f.month = private.class_month(c.starts_at);
  return case when used < cap then 'open' else 'limit' end;
end;
$$;
revoke all on function public.free_class_status(uuid) from public, anon;
grant execute on function public.free_class_status(uuid) to authenticated;

-- Take a place in a free class (counts toward the month). Returns the status after: 'claimed' when it worked.
create or replace function public.claim_free_class(p_class uuid)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  s text;
begin
  if (select public.view_only()) then
    raise exception 'View as is read-only' using errcode = '42501';
  end if;
  if me is null or not public.is_active() then
    raise exception 'Please sign in again.' using errcode = '42501';
  end if;
  -- One claim at a time per person, so two tabs can't go past the limit together.
  perform pg_advisory_xact_lock(hashtext('free_class:' || me::text));
  s := public.free_class_status(p_class);
  if s = 'open' then
    insert into public.free_class_claims (user_id, class_id, month)
      select me, c.id, private.class_month(c.starts_at) from public.live_classes c where c.id = p_class
    on conflict do nothing;
    return 'claimed';
  end if;
  return s;
end;
$$;
revoke all on function public.claim_free_class(uuid) from public, anon;
grant execute on function public.claim_free_class(uuid) to authenticated;

-- Give a free class back before it starts (a spot given back): it no longer counts, unless they already joined.
create or replace function public.release_free_class(p_class uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
begin
  if (select public.view_only()) then
    raise exception 'View as is read-only' using errcode = '42501';
  end if;
  delete from public.free_class_claims f
  using public.live_classes c
  where f.user_id = me and f.class_id = p_class and c.id = f.class_id and c.starts_at > now()
    and not exists (select 1 from public.class_attendance a where a.user_id = me and a.class_id = p_class);
end;
$$;
revoke all on function public.release_free_class(uuid) from public, anon;
grant execute on function public.release_free_class(uuid) to authenticated;

-- For the Live Classes page: the limit, how many I've used each month, which free classes are mine, and which
-- upcoming free classes have a live stream (without the links).
create or replace function public.my_free_classes()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'cap', (select free_classes_per_month from public.payment_settings limit 1),
    'used', coalesce((
      select jsonb_object_agg(to_char(m, 'YYYY-MM'), n) from (
        select f.month m, count(*) n from public.free_class_claims f where f.user_id = (select auth.uid()) group by f.month
      ) x
    ), '{}'::jsonb),
    'claimed', coalesce((select jsonb_agg(f.class_id) from public.free_class_claims f where f.user_id = (select auth.uid())), '[]'::jsonb),
    'streams', coalesce((
      select jsonb_agg(c.id) from public.live_classes c join public.live_class_links l on l.class_id = c.id
      where c.published and c.access = 'free' and c.starts_at > now() - interval '5 hours'
    ), '[]'::jsonb)
  )
  where public.is_active();
$$;
revoke all on function public.my_free_classes() from public, anon;
grant execute on function public.my_free_classes() to authenticated;

-- The stream link for a free class: members, staff, buyers, and anyone who took it as one of their free classes.
drop policy "live class links: join what your level includes" on public.live_class_links;
create policy "live class links: join what your level includes" on public.live_class_links
  for select to authenticated using (
    (select public.is_staff())
    or public.has_purchased(class_id)
    or exists (
      select 1 from public.live_classes c
      where c.id = class_id and c.published
        and ((select public.has_membership())
          or (c.access = 'free' and exists (
            select 1 from public.free_class_claims f where f.user_id = (select auth.uid()) and f.class_id = c.id)))
    )
  );

-- An in-person spot in a free class: the same.
drop policy "class reservations: reserve in-person spots" on public.class_reservations;
create policy "class reservations: reserve in-person spots" on public.class_reservations
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.live_classes c
      where c.id = class_id and c.published and c.in_person
        and ((select public.has_membership())
          or (c.access = 'free' and exists (
            select 1 from public.free_class_claims f where f.user_id = (select auth.uid()) and f.class_id = c.id)))
    )
  );
