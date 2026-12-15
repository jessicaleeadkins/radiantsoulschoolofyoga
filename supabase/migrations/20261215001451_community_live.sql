-- Community announcements (chosen audience) and live classes (join link by access level).

create type public.announcement_audience as enum ('everyone', 'members', 'trainees');

-- Currently enrolled trainees, plus staff.
create or replace function public.is_trainee()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and (level = 'trainee' or role in ('teacher', 'admin'))
  );
$$;
revoke execute on function public.is_trainee() from public, anon;
grant execute on function public.is_trainee() to authenticated;

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  body text not null check (length(trim(body)) > 0),
  link_url text,
  audience public.announcement_audience not null default 'everyone',
  published boolean not null default true,
  created_by uuid references public.profiles,
  created_at timestamptz not null default now()
);
create index announcements_created_by_idx on public.announcements (created_by);
create index announcements_published_idx on public.announcements (created_at desc) where published;

alter table public.announcements enable row level security;
create policy "announcements: read your audience" on public.announcements
  for select to authenticated using (
    (select public.is_staff())
    or (published and (
      audience = 'everyone'
      or (audience = 'members' and (select public.has_membership()))
      or (audience = 'trainees' and (select public.is_trainee()))
    ))
  );
create policy "announcements: staff insert" on public.announcements
  for insert to authenticated with check ((select public.is_staff()));
create policy "announcements: staff update" on public.announcements
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "announcements: staff delete" on public.announcements
  for delete to authenticated using ((select public.is_staff()));

-- The schedule is visible to every signed-in person; the join link lives apart so it can follow access.
create table public.live_classes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  description text,
  starts_at timestamptz not null,
  duration_minutes int not null default 60 check (duration_minutes between 5 and 300),
  access public.library_access not null default 'members',
  published boolean not null default true,
  recording_class_id uuid references public.library_classes on delete set null,
  created_by uuid references public.profiles,
  created_at timestamptz not null default now()
);
create index live_classes_starts_idx on public.live_classes (starts_at);
create index live_classes_created_by_idx on public.live_classes (created_by);
create index live_classes_recording_idx on public.live_classes (recording_class_id);

alter table public.live_classes enable row level security;
create policy "live classes: read the schedule" on public.live_classes
  for select to authenticated using ((select public.is_staff()) or published);
create policy "live classes: staff insert" on public.live_classes
  for insert to authenticated with check ((select public.is_staff()));
create policy "live classes: staff update" on public.live_classes
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "live classes: staff delete" on public.live_classes
  for delete to authenticated using ((select public.is_staff()));

create table public.live_class_links (
  class_id uuid primary key references public.live_classes on delete cascade,
  join_url text not null check (join_url ~ '^https://')
);

alter table public.live_class_links enable row level security;
create policy "live class links: join what your level includes" on public.live_class_links
  for select to authenticated using (
    (select public.is_staff())
    or exists (
      select 1 from public.live_classes c
      where c.id = class_id and c.published and (c.access = 'free' or (select public.has_membership()))
    )
  );
create policy "live class links: staff insert" on public.live_class_links
  for insert to authenticated with check ((select public.is_staff()));
create policy "live class links: staff update" on public.live_class_links
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "live class links: staff delete" on public.live_class_links
  for delete to authenticated using ((select public.is_staff()));
