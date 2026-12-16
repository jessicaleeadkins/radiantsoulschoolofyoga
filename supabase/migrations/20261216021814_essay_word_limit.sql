-- Essays are capped at 3,000 words by default; a teacher can set a higher limit on any essay.
update public.assignments set max_words = 3000 where kind = 'essay' and (max_words is null or max_words < 3000);

create or replace function public.default_essay_max_words()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.kind = 'essay' and new.max_words is null then new.max_words := 3000; end if;
  return new;
end;
$$;
create trigger assignments_default_max_words before insert or update of kind, max_words on public.assignments
  for each row execute function public.default_essay_max_words();
