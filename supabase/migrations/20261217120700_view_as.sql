-- View as: admins and teachers can step into a student's account to see and demo exactly what they see.
-- The app switches the browser to a session for that person. Each such session is recorded here; for a
-- real person it is read-only, and the database refuses every write made with it. Demo accounts are
-- fully working, so a whole flow can be shown in a training.

alter table public.profiles add column is_demo boolean not null default false;

create table public.view_as_sessions (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.profiles on delete cascade,
  target_id uuid not null references public.profiles on delete cascade,
  -- The Supabase session the app opened for the person being viewed (the JWT's session_id).
  target_session_id uuid not null,
  read_only boolean not null default true,
  started_at timestamptz not null default now(),
  ended_at timestamptz
);
create index view_as_sessions_session_idx on public.view_as_sessions (target_session_id) where ended_at is null;
create index view_as_sessions_staff_idx on public.view_as_sessions (staff_id);
create index view_as_sessions_target_idx on public.view_as_sessions (target_id);

-- Written by the server with the admin key only; staff can read the log.
alter table public.view_as_sessions enable row level security;
create policy "view as: staff read" on public.view_as_sessions
  for select to authenticated using ((select public.is_staff()));

-- True while this request is part of a read-only View as session.
create or replace function public.view_only()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.view_as_sessions v
     where v.target_session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid
       and v.read_only and v.ended_at is null
  );
$$;
revoke all on function public.view_only() from public, anon;
grant execute on function public.view_only() to authenticated;

-- Every table: no inserts, updates or deletes from a read-only View as session.
do $$
declare t record;
begin
  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity and c.relname <> 'view_as_sessions'
  loop
    execute format('create policy "view as is read-only: insert" on public.%I as restrictive for insert to authenticated with check (not (select public.view_only()))', t.relname);
    execute format('create policy "view as is read-only: update" on public.%I as restrictive for update to authenticated using (not (select public.view_only()))', t.relname);
    execute format('create policy "view as is read-only: delete" on public.%I as restrictive for delete to authenticated using (not (select public.view_only()))', t.relname);
  end loop;
end;
$$;

-- Functions that write past row security get the same rule. The bell still shows the person's unread count.
alter function public.sync_my_notifications() rename to sync_notifications;
alter function public.sync_notifications() set schema private;
revoke all on function private.sync_notifications() from public, anon, authenticated;

create or replace function public.sync_my_notifications()
returns int language plpgsql security definer set search_path = ''
as $$
begin
  if (select public.view_only()) then
    return (select count(*)::int from public.notifications
             where user_id = (select auth.uid()) and read_at is null and dismissed_at is null);
  end if;
  return private.sync_notifications();
end;
$$;
revoke all on function public.sync_my_notifications() from public, anon;
grant execute on function public.sync_my_notifications() to authenticated;

alter function public.submit_quiz(uuid, int[]) rename to submit_quiz_inner;
alter function public.submit_quiz_inner(uuid, int[]) set schema private;
revoke all on function private.submit_quiz_inner(uuid, int[]) from public, anon, authenticated;

create or replace function public.submit_quiz(p_lesson uuid, p_answers int[])
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  if (select public.view_only()) then
    raise exception 'View as is read-only' using errcode = '42501';
  end if;
  return private.submit_quiz_inner(p_lesson, p_answers);
end;
$$;
revoke all on function public.submit_quiz(uuid, int[]) from public, anon;
grant execute on function public.submit_quiz(uuid, int[]) to authenticated;
