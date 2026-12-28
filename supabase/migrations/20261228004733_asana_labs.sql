-- Asana Labs: in-person sessions open to students and the community. A teacher ticks off the students who
-- came; each one marked present gets the lab's minutes in their hours (Techniques, Training & Practice) straight
-- away, through the existing session_blocks / block_categories / attendance tables. Community guests are only a
-- headcount.

alter table public.session_blocks
  add column cohort_id uuid references public.cohorts on delete set null,
  add column guests int not null default 0 check (guests between 0 and 500),
  add column note text check (note is null or length(note) <= 500),
  add column created_by uuid default auth.uid() references public.profiles on delete set null,
  add column created_at timestamptz not null default now();
alter table public.session_blocks add constraint session_blocks_title_check check (length(trim(title)) between 1 and 120);
alter table public.session_blocks add constraint session_blocks_minutes_max check (minutes <= 600);
create index session_blocks_held_on_idx on public.session_blocks (held_on desc);

alter table public.attendance
  add column marked_by uuid default auth.uid() references public.profiles on delete set null,
  add column marked_at timestamptz not null default now();

create policy "session_blocks: staff delete" on public.session_blocks for delete to authenticated using ((select public.is_staff()));

-- Only students in (or graduated from) one of the lab's trainings can be marked present.
create or replace function private.attendance_is_student()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.block_categories bc
    join public.training_enrolments e on e.training_code = bc.program and e.user_id = new.user_id
    where bc.block_id = new.block_id
  ) then
    raise exception 'Only students in this lab''s training can be marked present.' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger attendance_is_student before insert on public.attendance
  for each row execute function private.attendance_is_student();
