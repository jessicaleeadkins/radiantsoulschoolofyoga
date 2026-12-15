-- One path per module: lessons and assignments share one order (their sort numbers no longer overlap),
-- and modules get a short description.

alter table public.modules add column description text;

-- Keep today's order: lessons first, then readings and reflections.
update public.assignments a
set sort = a.sort + coalesce((select max(l.sort) from public.lessons l where l.module_id = a.module_id), 0);
