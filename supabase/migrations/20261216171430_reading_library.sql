-- The Reading library: the student manual, required books and recommended reading for each training.
-- Students and graduates see their own training's readings; 300-hour students also see the 200-hour ones.

create table public.readings (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 200),
  author text check (author is null or char_length(author) <= 200),
  url text check (url is null or url ~* '^https?://'),
  kind text not null default 'recommended' check (kind in ('manual', 'required', 'recommended')),
  programs text[] not null default '{200HR}' check (cardinality(programs) >= 1 and programs <@ array['200HR', '300HR']),
  module_id uuid references public.modules on delete set null,
  note text check (note is null or char_length(note) <= 1000),
  sort int not null default 0,
  published boolean not null default true,
  created_by uuid references public.profiles default auth.uid(),
  created_at timestamptz not null default now()
);
create index readings_module_idx on public.readings (module_id);

-- The trainings whose readings the signed-in person sees.
create or replace function public.my_reading_programs()
returns text[] language sql stable security definer set search_path = ''
as $$
  select case
    when p.role in ('teacher', 'admin') then array['200HR', '300HR']
    when p.level in ('trainee', 'alumni') and p.program = '300HR' then array['200HR', '300HR']
    when p.level in ('trainee', 'alumni') and p.program = '200HR' then array['200HR']
    else array[]::text[]
  end
  from public.profiles p where p.id = (select auth.uid());
$$;
revoke all on function public.my_reading_programs() from public, anon;
grant execute on function public.my_reading_programs() to authenticated;

alter table public.readings enable row level security;
create policy "readings: staff see all, students see their trainings'" on public.readings
  for select to authenticated using (
    (select public.is_staff())
    or (published and programs && coalesce((select public.my_reading_programs()), array[]::text[]))
  );
create policy "readings: staff add" on public.readings for insert to authenticated with check ((select public.is_staff()));
create policy "readings: staff change" on public.readings for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "readings: staff remove" on public.readings for delete to authenticated using ((select public.is_staff()));
create policy "active accounts only" on public.readings as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));

-- Reading can be pinned to the menu too.
alter table public.profiles drop constraint profiles_menu_tabs_ok;
alter table public.profiles add constraint profiles_menu_tabs_ok check (
  menu_tabs is null
  or (cardinality(menu_tabs) <= 4 and menu_tabs <@ array['training', 'hours', 'reading', 'coach', 'classes', 'library', 'community']::text[])
);
