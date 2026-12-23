-- A few free videos: each video is for members, or free for anyone with an account (up to 5 at once).
-- Every video starts members-only; the teacher opens the few they choose.

update public.library_classes set access = 'members' where access = 'free';

-- At most 5 videos are free at a time.
create or replace function private.free_video_limit()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.access = 'free' and (tg_op = 'INSERT' or old.access is distinct from 'free')
    and (select count(*) from public.library_classes where access = 'free' and id <> new.id) >= 5 then
    raise exception 'Up to 5 videos can be free at once. Make another one members-only first.' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger library_classes_free_limit before insert or update of access on public.library_classes
  for each row execute function private.free_video_limit();

-- Free videos play for anyone signed in; everything else as before.
drop policy "library: read what your level includes" on public.library_classes;
create policy "library: read what your level includes" on public.library_classes
  for select to authenticated using (
    (select public.is_staff())
    or (published and (
      access = 'free'
      or (select public.has_membership())
      or public.has_purchased(id)
      or exists (select 1 from public.live_classes lc where lc.recording_class_id = library_classes.id and public.has_purchased(lc.id))
    ))
  );

create or replace function public.library_catalog()
returns table (id uuid, title text, description text, duration_minutes int, style text, access public.library_access, created_at timestamptz, unlocked boolean, watch_until timestamptz)
language sql stable security definer set search_path = ''
as $$
  select l.id, l.title, l.description, l.duration_minutes, l.style, l.access, l.created_at,
    k.forever or k.rented_until is not null,
    case when k.forever then null else k.rented_until end
  from public.library_classes l
  cross join lateral (
    select
      l.access = 'free'
        or public.has_membership()
        or exists (select 1 from public.purchases p where p.user_id = (select auth.uid()) and p.item_id = l.id and p.expires_at is null)
        or exists (select 1 from public.live_classes lc where lc.recording_class_id = l.id and public.has_purchased(lc.id)) as forever,
      (select max(p.expires_at) from public.purchases p
        where p.user_id = (select auth.uid()) and p.item_id = l.id and p.expires_at > now()) as rented_until
  ) k
  where l.published and public.is_active();
$$;
