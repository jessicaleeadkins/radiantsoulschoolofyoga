-- Community forum: questions and replies, in a School space (trainees, alumni, staff) or an Everyone space.
-- A private question is seen only by the person who asked and by teachers.

create type public.forum_space as enum ('school', 'everyone');

create or replace function public.is_school_member()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and (level in ('trainee', 'alumni') or role in ('teacher', 'admin'))
  );
$$;
revoke execute on function public.is_school_member() from public, anon;
grant execute on function public.is_school_member() to authenticated;

create table public.forum_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  author_name text,
  author_is_staff boolean not null default false,
  space public.forum_space not null default 'everyone',
  title text not null check (length(trim(title)) between 1 and 200),
  body text not null check (length(trim(body)) between 1 and 5000),
  private boolean not null default false,
  pinned boolean not null default false,
  reply_count int not null default 0,
  created_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now()
);
create index forum_posts_author_idx on public.forum_posts (author_id);
create index forum_posts_feed_idx on public.forum_posts (space, pinned desc, last_activity_at desc);

create table public.forum_replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.forum_posts on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles on delete cascade,
  author_name text,
  author_is_staff boolean not null default false,
  body text not null check (length(trim(body)) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index forum_replies_post_idx on public.forum_replies (post_id, created_at);
create index forum_replies_author_idx on public.forum_replies (author_id);

-- Names are stamped at write time, so readers never need to see other people's profiles.
create or replace function public.forum_stamp_author()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare p record;
begin
  select full_name, role into p from public.profiles where id = new.author_id;
  new.author_name := coalesce(nullif(split_part(trim(coalesce(p.full_name, '')), ' ', 1), ''), 'A student');
  new.author_is_staff := coalesce(p.role in ('teacher', 'admin'), false);
  return new;
end;
$$;
create trigger forum_posts_stamp before insert on public.forum_posts
  for each row execute function public.forum_stamp_author();
create trigger forum_replies_stamp before insert on public.forum_replies
  for each row execute function public.forum_stamp_author();

create or replace function public.forum_count_replies()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.forum_posts set reply_count = reply_count + 1, last_activity_at = now() where id = new.post_id;
    return new;
  else
    update public.forum_posts set reply_count = greatest(reply_count - 1, 0) where id = old.post_id;
    return old;
  end if;
end;
$$;
create trigger forum_replies_count after insert or delete on public.forum_replies
  for each row execute function public.forum_count_replies();

alter table public.forum_posts enable row level security;
create policy "forum posts: read what your space and privacy allow" on public.forum_posts
  for select to authenticated using (
    author_id = (select auth.uid())
    or (select public.is_staff())
    or (not private and (space = 'everyone' or (select public.is_school_member())))
  );
create policy "forum posts: post as yourself where you belong" on public.forum_posts
  for insert to authenticated with check (
    author_id = (select auth.uid())
    and (space = 'everyone' or (select public.is_school_member()))
    and (not pinned or (select public.is_staff()))
  );
create policy "forum posts: staff moderate" on public.forum_posts
  for update to authenticated using ((select public.is_staff())) with check ((select public.is_staff()));
create policy "forum posts: authors and staff delete" on public.forum_posts
  for delete to authenticated using (author_id = (select auth.uid()) or (select public.is_staff()));

alter table public.forum_replies enable row level security;
-- The post subquery runs under the reader's own rules, so replies follow their post.
create policy "forum replies: read replies to posts you can see" on public.forum_replies
  for select to authenticated using (exists (select 1 from public.forum_posts p where p.id = post_id));
create policy "forum replies: reply as yourself to posts you can see" on public.forum_replies
  for insert to authenticated with check (
    author_id = (select auth.uid())
    and exists (select 1 from public.forum_posts p where p.id = post_id)
  );
create policy "forum replies: authors and staff delete" on public.forum_replies
  for delete to authenticated using (author_id = (select auth.uid()) or (select public.is_staff()));
