-- A category always belongs to the same program as the block tag or log it is attached to,
-- so a 200HR category can never fill a 300HR ring (and the reverse).
create or replace function public.category_matches_program()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.category_id is not null and not exists (
    select 1 from public.ya_categories c
    where c.id = new.category_id and c.program = new.program
  ) then
    raise exception 'category belongs to a different program' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger block_categories_category_program
  before insert or update on public.block_categories
  for each row execute function public.category_matches_program();

-- Runs after practice_logs_program (triggers fire in name order), so new.program is already set.
create trigger practice_logs_z_category_program
  before insert or update on public.practice_logs
  for each row execute function public.category_matches_program();

revoke all on function public.category_matches_program() from anon, authenticated, public;
