-- Members (while their membership is active), trainees, alumni and staff join live classes and
-- workshops without paying, and reserve in-person spots for free. Free accounts still pay.

drop policy "live class links: join what your level includes" on public.live_class_links;
create policy "live class links: join what your level includes" on public.live_class_links
  for select to authenticated using (
    (select public.is_staff())
    or public.has_purchased(class_id)
    or exists (
      select 1 from public.live_classes c
      where c.id = class_id and c.published
        and (c.access = 'free' or (select public.has_membership()))
    )
  );

create table public.class_reservations (
  class_id uuid not null references public.live_classes on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (class_id, user_id)
);
create index class_reservations_user_idx on public.class_reservations (user_id);

alter table public.class_reservations enable row level security;
create policy "class reservations: own or staff read" on public.class_reservations
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "class reservations: members reserve in-person spots" on public.class_reservations
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and (select public.has_membership())
    and exists (select 1 from public.live_classes c where c.id = class_id and c.published and c.in_person)
  );
create policy "class reservations: give your spot back" on public.class_reservations
  for delete to authenticated using (user_id = (select auth.uid()) or (select public.is_staff()));
create policy "active accounts only" on public.class_reservations as restrictive for all to authenticated
  using ((select public.is_active())) with check ((select public.is_active()));
