import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile, isStaffRole } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { moduleDates } from "@/lib/training-data";
import { toEmbedUrl, type LessonKind } from "@/lib/embeds";
import { canOpenModule, lockedLessons, stepAfter, stepHref } from "@/lib/training";
import { todayInSchoolTz } from "@/lib/practice";
import { ContentNoteGate } from "@/components/ContentNoteGate";
import { LessonDoneButton } from "./LessonDoneButton";
import { LectureQuiz } from "./LectureQuiz";
import { card, secondaryButton } from "@/components/ui";

export default async function LessonPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  const profile = await requireProfile();
  const supabase = await createServerClient();

  const { data: lesson } = await supabase
    .from("lessons")
    .select("id, module_id, title, kind, url, body, content_note, sort, published, summary")
    .eq("id", lessonId)
    .maybeSingle();
  if (!lesson) notFound();

  const { data: mod } = await supabase
    .from("modules")
    .select("id, number, title, opens_on, program")
    .eq("id", lesson.module_id)
    .maybeSingle();
  if (!mod) notFound();
  const opensOn = (await moduleDates(supabase, profile.id)).get(mod.id) ?? null;
  if (!canOpenModule({ ...mod, opens_on: opensOn }, profile, todayInSchoolTz(new Date()))) notFound();

  const [{ data: siblings }, { data: siblingTasks }, { data: progress }, { data: quizRows }] = await Promise.all([
    supabase.from("lessons").select("id, sort").eq("module_id", mod.id).eq("published", true),
    supabase.from("assignments").select("id, sort").eq("module_id", mod.id).eq("published", true),
    supabase.from("lesson_progress").select("lesson_id").eq("user_id", profile.id),
    supabase.from("lesson_quiz_questions").select("id, lesson_id, prompt, options, sort").order("sort"),
  ]);
  const doneIds = new Set((progress ?? []).map((p) => p.lesson_id));
  const quizIds = new Set((quizRows ?? []).map((q) => q.lesson_id));
  const questions = (quizRows ?? []).filter((q) => q.lesson_id === lesson.id);
  // Lessons and assignments share one path, so a quiz locks whatever comes after it.
  const path = [...(siblings ?? []), ...(siblingTasks ?? [])];
  const isLocked = !isStaffRole(profile.role) && lockedLessons(path, quizIds, doneIds).has(lesson.id);
  const done = doneIds.has(lesson.id);
  const following = stepAfter(siblings ?? [], siblingTasks ?? [], lesson.id);
  const moduleHref = `/app/training/${mod.id}`;
  const nextHref = following ? stepHref(following) : moduleHref;

  const embed = lesson.url ? toEmbedUrl(lesson.kind as LessonKind, lesson.url) : null;

  if (isLocked) {
    return (
      <div className="flex flex-col gap-6">
        <Link href={moduleHref} className="text-brand underline-offset-4 hover:underline">
          ← Module {mod.number}: {mod.title}
        </Link>
        <h1 className="text-2xl font-medium text-brand">{lesson.title}</h1>
        <p className={card}>This lesson opens when you pass the quiz on the lecture before it.</p>
        <Link href={moduleHref} className={`${secondaryButton} self-start`}>
          Back to the module
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Link href={moduleHref} className="text-brand underline-offset-4 hover:underline">
        ← Module {mod.number}: {mod.title}
      </Link>
      <h1 className="text-2xl font-medium text-brand">{lesson.title}</h1>
      {lesson.summary && <p className="whitespace-pre-line text-ink/80">{lesson.summary}</p>}

      <ContentNoteGate note={lesson.content_note} backHref={moduleHref}>
        <div className="flex flex-col gap-6">
          {embed && (
            <div className="relative w-full overflow-hidden rounded-2xl bg-ink/5" style={{ paddingTop: "56.25%" }}>
              <iframe
                src={embed}
                title={lesson.title}
                className="absolute inset-0 h-full w-full border-0"
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                allowFullScreen
                loading="lazy"
              />
            </div>
          )}
          {lesson.kind === "reading" && lesson.body && <article className={`${card} whitespace-pre-wrap`}>{lesson.body}</article>}
          {lesson.kind === "link" && lesson.url && (
            <a href={lesson.url} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
              Open the resource
            </a>
          )}
          {lesson.url && embed && (
            <a href={lesson.url} target="_blank" rel="noopener noreferrer" className="text-brand underline underline-offset-4">
              Open in a new tab
            </a>
          )}
          {questions.length > 0 ? (
            <LectureQuiz
              lessonId={lesson.id}
              questions={questions.map((q) => ({ id: q.id, prompt: q.prompt, options: q.options }))}
              passed={done}
              nextHref={nextHref}
            />
          ) : (
            <LessonDoneButton lessonId={lesson.id} done={done} nextHref={nextHref} />
          )}
        </div>
      </ContentNoteGate>
    </div>
  );
}
