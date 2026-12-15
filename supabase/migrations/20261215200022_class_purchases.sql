-- Buying single live classes, workshops and library videos. Members' live-stream classes are included;
-- workshops and in-person spots are bought by everyone. A class bought includes its recording.

alter table public.live_classes add column kind text not null default 'class' check (kind in ('class', 'workshop'));
alter table public.live_classes add column price_cents int check (price_cents is null or price_cents >= 0);
alter table public.live_classes add column in_person boolean not null default false;
alter table public.live_classes add column location text check (location is null or length(location) <= 300);

create or replace function public.has_purchased(p_item uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.purchases where user_id = (select auth.uid()) and item_id = p_item);
$$;
revoke execute on function public.has_purchased(uuid) from public, anon;
grant execute on function public.has_purchased(uuid) to authenticated;

drop policy "live class links: join what your level includes" on public.live_class_links;
create policy "live class links: join what your level includes" on public.live_class_links
  for select to authenticated using (
    (select public.is_staff())
    or public.has_purchased(class_id)
    or exists (
      select 1 from public.live_classes c
      where c.id = class_id and c.published
        and (c.access = 'free' or (c.kind = 'class' and (select public.has_membership())))
    )
  );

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

-- What the library offers, without the video links, so locked videos can be shown and bought.
create or replace function public.library_catalog()
returns table (id uuid, title text, description text, duration_minutes int, style text, access public.library_access,
               created_at timestamptz, unlocked boolean)
language sql stable security definer set search_path = ''
as $$
  select l.id, l.title, l.description, l.duration_minutes, l.style, l.access, l.created_at,
    (l.access = 'free' or public.has_membership() or public.has_purchased(l.id)
      or exists (select 1 from public.live_classes lc where lc.recording_class_id = l.id and public.has_purchased(lc.id)))
  from public.library_classes l
  where l.published and public.is_active();
$$;
revoke execute on function public.library_catalog() from public, anon;
grant execute on function public.library_catalog() to authenticated;
