-- Cue Coach practices: teachers see people in a training (now or graduated). Someone who only bought
-- Cue Coach, or tried it, is seen by admins alone. Everyone still sees all of their own.
drop policy "coach sessions: own or staff read" on public.coach_sessions;
create policy "coach sessions: own, admins, or teachers for people in a training" on public.coach_sessions
  for select to authenticated using (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or ((select public.is_staff()) and exists (select 1 from public.training_enrolments e where e.user_id = coach_sessions.user_id))
  );

drop policy "coach sessions: finish your own, or staff add a note" on public.coach_sessions;
create policy "coach sessions: finish your own, or staff add a note" on public.coach_sessions
  for update to authenticated
  using (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or ((select public.is_staff()) and exists (select 1 from public.training_enrolments e where e.user_id = coach_sessions.user_id))
  )
  with check (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or ((select public.is_staff()) and exists (select 1 from public.training_enrolments e where e.user_id = coach_sessions.user_id))
  );

-- View as signs a teacher in as the person, so the same rule has to hold there. Demo accounts aren't read-only, and stay open.
create or replace function public.view_as_hides_coach()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.view_as_sessions v
      join public.profiles s on s.id = v.staff_id
     where v.target_session_id = nullif(auth.jwt() ->> 'session_id', '')::uuid
       and v.read_only and v.ended_at is null and s.role <> 'admin'
  ) and not exists (select 1 from public.training_enrolments e where e.user_id = (select auth.uid()));
$$;
revoke all on function public.view_as_hides_coach() from public, anon;
grant execute on function public.view_as_hides_coach() to authenticated;
create policy "coach sessions: private from teachers in view as" on public.coach_sessions
  as restrictive for select to authenticated using (not (select public.view_as_hides_coach()));
