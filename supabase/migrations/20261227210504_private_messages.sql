-- Private messages between the school's staff and its people.
--
-- A thread is between one staff member (teacher or admin) and one person (a member or a student).
--   Staff start a thread with one person, or send the same message to a group: each person gets their own
--   private thread, so replies stay private.
--   Students (in a training or graduated) can start a thread with a teacher or admin. Members reply only.
--   Students and members never message each other.
-- Admins can read every thread, for the school's safety; the app says so where messages are written.
-- Reading in View as: only when the person viewing is an admin (a teacher viewing as a student doesn't see
-- that student's messages with other staff).

create table public.message_threads (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.profiles on delete cascade,
  student_id uuid not null references public.profiles on delete cascade,
  subject text not null check (length(trim(subject)) between 1 and 120),
  created_by uuid not null references public.profiles on delete cascade,
  -- Threads sent together as one group message share this id.
  group_send_id uuid,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  last_sender_id uuid references public.profiles on delete set null,
  staff_read_at timestamptz,
  student_read_at timestamptz,
  check (staff_id <> student_id)
);
create index message_threads_staff_idx on public.message_threads (staff_id, last_message_at desc);
create index message_threads_student_idx on public.message_threads (student_id, last_message_at desc);
create index message_threads_recent_idx on public.message_threads (last_message_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.message_threads on delete cascade,
  sender_id uuid not null references public.profiles on delete cascade,
  body text not null check (length(trim(body)) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index messages_thread_idx on public.messages (thread_id, created_at);

-- Messages can be read here, or in View as when the person viewing is an admin.
create or replace function public.messages_open()
returns boolean language sql stable security definer set search_path = ''
as $$
  select not public.view_only() or exists (
    select 1 from public.view_as_sessions v join public.profiles s on s.id = v.staff_id
    where v.target_session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid
      and v.ended_at is null and s.role = 'admin'
  );
$$;
revoke all on function public.messages_open() from public, anon;
grant execute on function public.messages_open() to authenticated;

-- Whether I may read a thread: I'm in it, or I'm an admin.
create or replace function public.can_read_thread(t public.message_threads)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.messages_open()
    and ((select auth.uid()) in (t.staff_id, t.student_id) or public.is_admin());
$$;
revoke all on function public.can_read_thread(public.message_threads) from public, anon;
grant execute on function public.can_read_thread(public.message_threads) to authenticated;

alter table public.message_threads enable row level security;
alter table public.messages enable row level security;
-- Written only through the functions below.
create policy "message threads: people in them and admins read" on public.message_threads for select to authenticated
  using (public.can_read_thread(message_threads));
create policy "messages: people in the thread and admins read" on public.messages for select to authenticated
  using (exists (select 1 from public.message_threads t where t.id = thread_id and public.can_read_thread(t)));
create policy "active accounts only" on public.message_threads as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));
create policy "active accounts only" on public.messages as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));
create policy "view as is read-only: insert" on public.message_threads as restrictive for insert to authenticated with check (not (select public.view_only()));
create policy "view as is read-only: update" on public.message_threads as restrictive for update to authenticated using (not (select public.view_only()));
create policy "view as is read-only: delete" on public.message_threads as restrictive for delete to authenticated using (not (select public.view_only()));
create policy "view as is read-only: insert" on public.messages as restrictive for insert to authenticated with check (not (select public.view_only()));
create policy "view as is read-only: update" on public.messages as restrictive for update to authenticated using (not (select public.view_only()));
create policy "view as is read-only: delete" on public.messages as restrictive for delete to authenticated using (not (select public.view_only()));

-- A new message shows in the bell.
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'module_opened', 'work_returned', 'announcement', 'forum_reply', 'forum_post', 'library_video', 'class_starting',
  'account_approved', 'enrolment_approved', 'payment_received', 'membership_active', 'membership_ended',
  'review_essay', 'review_hours', 'signup_request', 'enrolment_request', 'payment', 'membership_new', 'membership_cancelled',
  'coach_note', 'coach_challenge', 'ytt_interest', 'ytt_invite', 'membership_invite', 'invite_300', 'streak_milestone',
  'message'
));

create or replace function private.display_name(p public.profiles)
returns text language sql stable set search_path = ''
as $$ select coalesce(nullif(trim(p.full_name), ''), split_part(p.email, '@', 1), 'Someone'); $$;

create or replace function private.message_writable()
returns uuid language plpgsql stable security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if (select public.view_only()) then
    raise exception 'View as is read-only' using errcode = '42501';
  end if;
  if me is null or not public.is_active() then
    raise exception 'Please sign in again.' using errcode = '42501';
  end if;
  return me;
end;
$$;
revoke all on function private.message_writable() from public, anon, authenticated;

create or replace function private.notify_message(p_thread public.message_threads, p_from uuid, p_body text, p_message uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  sender public.profiles;
  recipient uuid := case when p_from = p_thread.staff_id then p_thread.student_id else p_thread.staff_id end;
begin
  select * into sender from public.profiles where id = p_from;
  perform private.notify(recipient, 'message', 'Message from ' || private.display_name(sender),
    p_thread.subject || ': ' || left(regexp_replace(p_body, '\s+', ' ', 'g'), 120),
    '/app/messages/' || p_thread.id, 'message:' || p_message);
end;
$$;
revoke all on function private.notify_message(public.message_threads, uuid, text, uuid) from public, anon, authenticated;

-- Start a message. Staff: to one or more members or students (up to 500), each in their own thread.
-- Students: to one teacher or admin. Returns the new threads' ids.
create or replace function public.start_message(p_to uuid[], p_subject text, p_body text)
returns uuid[] language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := private.message_writable();
  my public.profiles;
  staff boolean;
  batch uuid := gen_random_uuid();
  to_ids uuid[];
  r public.profiles;
  t public.message_threads;
  m uuid;
  made uuid[] := '{}';
begin
  select * into my from public.profiles where id = me;
  staff := my.role in ('teacher', 'admin');
  select coalesce(array_agg(distinct x), '{}') into to_ids from unnest(p_to) x where x is not null and x <> me;
  if length(trim(coalesce(p_subject, ''))) not between 1 and 120 then
    raise exception 'Please add a subject (up to 120 characters).' using errcode = '22023';
  end if;
  if length(trim(coalesce(p_body, ''))) not between 1 and 5000 then
    raise exception 'Please write a message (up to 5,000 characters).' using errcode = '22023';
  end if;
  if cardinality(to_ids) = 0 then
    raise exception 'Please choose who the message is for.' using errcode = '22023';
  end if;
  if staff then
    if cardinality(to_ids) > 500 then
      raise exception 'A message can go to up to 500 people at once.' using errcode = '22023';
    end if;
    if exists (
      select 1 from unnest(to_ids) x left join public.profiles p on p.id = x
      where p.id is null or p.disabled_at is not null or p.role not in ('member', 'student')
    ) then
      raise exception 'Messages go to members and students with active accounts.' using errcode = '22023';
    end if;
  else
    if my.role <> 'student' then
      raise exception 'Messages to the school are for students. Members can reply to a message from the school.' using errcode = '42501';
    end if;
    if cardinality(to_ids) <> 1 or not exists (
      select 1 from public.profiles p where p.id = to_ids[1] and p.role in ('teacher', 'admin') and p.disabled_at is null
    ) then
      raise exception 'Please choose a teacher to write to.' using errcode = '22023';
    end if;
  end if;

  for r in select p.* from public.profiles p where p.id = any (to_ids) loop
    insert into public.message_threads (staff_id, student_id, subject, created_by, group_send_id, last_sender_id,
        staff_read_at, student_read_at)
      values (case when staff then me else r.id end, case when staff then r.id else me end, trim(p_subject), me,
        case when cardinality(to_ids) > 1 then batch end, me,
        case when staff then now() end, case when staff then null else now() end)
      returning * into t;
    insert into public.messages (thread_id, sender_id, body) values (t.id, me, trim(p_body)) returning id into m;
    perform private.notify_message(t, me, trim(p_body), m);
    made := made || t.id;
  end loop;
  return made;
end;
$$;
revoke all on function public.start_message(uuid[], text, text) from public, anon;
grant execute on function public.start_message(uuid[], text, text) to authenticated;

-- Reply in a thread I'm in.
create or replace function public.reply_message(p_thread uuid, p_body text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := private.message_writable();
  t public.message_threads;
  m uuid;
begin
  select * into t from public.message_threads where id = p_thread;
  if t.id is null or me not in (t.staff_id, t.student_id) then
    raise exception 'We couldn''t find that conversation.' using errcode = 'P0002';
  end if;
  if length(trim(coalesce(p_body, ''))) not between 1 and 5000 then
    raise exception 'Please write a message (up to 5,000 characters).' using errcode = '22023';
  end if;
  if exists (select 1 from public.profiles p where p.id = case when me = t.staff_id then t.student_id else t.staff_id end and p.disabled_at is not null) then
    raise exception 'This account is turned off, so it can''t get messages.' using errcode = '22023';
  end if;
  insert into public.messages (thread_id, sender_id, body) values (t.id, me, trim(p_body)) returning id into m;
  update public.message_threads set
    last_message_at = clock_timestamp(), last_sender_id = me,
    staff_read_at = case when me = staff_id then clock_timestamp() else staff_read_at end,
    student_read_at = case when me = student_id then clock_timestamp() else student_read_at end
  where id = t.id;
  perform private.notify_message(t, me, trim(p_body), m);
  return m;
end;
$$;
revoke all on function public.reply_message(uuid, text) from public, anon;
grant execute on function public.reply_message(uuid, text) to authenticated;

-- Opening a thread marks it read for me (nothing happens in View as).
create or replace function public.mark_thread_read(p_thread uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare me uuid := (select auth.uid());
begin
  if me is null or (select public.view_only()) then return; end if;
  update public.message_threads set
    staff_read_at = case when me = staff_id then clock_timestamp() else staff_read_at end,
    student_read_at = case when me = student_id then clock_timestamp() else student_read_at end
  where id = p_thread and me in (staff_id, student_id);
  update public.notifications set read_at = coalesce(read_at, now())
  where user_id = me and kind = 'message' and href = '/app/messages/' || p_thread and read_at is null;
end;
$$;
revoke all on function public.mark_thread_read(uuid) from public, anon;
grant execute on function public.mark_thread_read(uuid) to authenticated;

-- Conversations with a new message for me.
create or replace function public.my_unread_messages()
returns integer language sql stable security definer set search_path = ''
as $$
  select case when not public.messages_open() then 0 else (
    select count(*)::int from public.message_threads t
    where (t.staff_id = (select auth.uid()) and t.last_sender_id is distinct from t.staff_id
           and (t.staff_read_at is null or t.staff_read_at < t.last_message_at))
       or (t.student_id = (select auth.uid()) and t.last_sender_id is distinct from t.student_id
           and (t.student_read_at is null or t.student_read_at < t.last_message_at))
  ) end;
$$;
revoke all on function public.my_unread_messages() from public, anon;
grant execute on function public.my_unread_messages() to authenticated;

-- My conversations, newest first, with the other person's name. Admins can ask for every conversation.
create or replace function public.my_threads(p_all boolean default false)
returns table (id uuid, subject text, other_name text, staff_name text, student_name text, mine boolean,
  last_message_at timestamptz, unread boolean, preview text)
language sql stable security definer set search_path = ''
as $$
  select t.id, t.subject,
    private.display_name(case when t.staff_id = (select auth.uid()) then st else sf end),
    private.display_name(sf), private.display_name(st),
    (select auth.uid()) in (t.staff_id, t.student_id),
    t.last_message_at,
    (t.staff_id = (select auth.uid()) and t.last_sender_id is distinct from t.staff_id
       and (t.staff_read_at is null or t.staff_read_at < t.last_message_at))
    or (t.student_id = (select auth.uid()) and t.last_sender_id is distinct from t.student_id
       and (t.student_read_at is null or t.student_read_at < t.last_message_at)),
    (select left(regexp_replace(m.body, '\s+', ' ', 'g'), 140) from public.messages m where m.thread_id = t.id order by m.created_at desc limit 1)
  from public.message_threads t
  join public.profiles sf on sf.id = t.staff_id
  join public.profiles st on st.id = t.student_id
  where public.messages_open() and public.is_active()
    and ((select auth.uid()) in (t.staff_id, t.student_id) or (p_all and public.is_admin()))
  order by t.last_message_at desc
  limit 200;
$$;
revoke all on function public.my_threads(boolean) from public, anon;
grant execute on function public.my_threads(boolean) to authenticated;

-- One conversation with its messages, oldest first.
create or replace function public.thread_messages(p_thread uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'id', t.id, 'subject', t.subject,
    'staff_name', private.display_name(sf), 'student_name', private.display_name(st),
    'student_id', t.student_id,
    'mine', (select auth.uid()) in (t.staff_id, t.student_id),
    'can_reply', (select auth.uid()) in (t.staff_id, t.student_id) and sf.disabled_at is null and st.disabled_at is null,
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'body', m.body, 'created_at', m.created_at,
        'sender_name', private.display_name(sp), 'from_staff', m.sender_id = t.staff_id,
        'mine', m.sender_id = (select auth.uid())) order by m.created_at)
      from public.messages m join public.profiles sp on sp.id = m.sender_id
      where m.thread_id = t.id
    ), '[]'::jsonb)
  )
  from public.message_threads t
  join public.profiles sf on sf.id = t.staff_id
  join public.profiles st on st.id = t.student_id
  where t.id = p_thread and public.is_active() and public.can_read_thread(t);
$$;
revoke all on function public.thread_messages(uuid) from public, anon;
grant execute on function public.thread_messages(uuid) to authenticated;

-- Teachers and admins a student can write to.
create or replace function public.message_staff()
returns table (id uuid, name text, role public.user_role)
language sql stable security definer set search_path = ''
as $$
  select p.id, private.display_name(p), p.role from public.profiles p
  where p.role in ('teacher', 'admin') and p.disabled_at is null and not p.is_demo and public.is_active()
    and exists (select 1 from public.profiles me where me.id = (select auth.uid()) and me.role in ('student', 'teacher', 'admin'))
  order by p.role desc, 2;
$$;
revoke all on function public.message_staff() from public, anon;
grant execute on function public.message_staff() to authenticated;
