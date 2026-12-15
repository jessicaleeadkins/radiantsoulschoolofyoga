-- Teachers can delete lessons and assignments. Progress and quizzes go with a lesson;
-- an assignment that students have answered stays (submissions restrict the delete), so it can only be hidden.
create policy "lessons: staff delete" on public.lessons
  for delete to authenticated using ((select public.is_staff()));
create policy "assignments: staff delete" on public.assignments
  for delete to authenticated using ((select public.is_staff()));
