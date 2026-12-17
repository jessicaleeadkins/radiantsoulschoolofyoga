import Link from "next/link";
import { notFound } from "next/navigation";
import { isStaffRole, requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { moduleDates } from "@/lib/training-data";
import { canOpenModule, latestByAssignment, lockedLessons, SUBMISSION_LABEL } from "@/lib/training";
import { todayInSchoolTz } from "@/lib/practice";
import { SubmitForm } from "./SubmitForm";
import { GuidedForm } from "./GuidedForm";
import { kindLabel, readAnswerNotes, readAnswers, readPrompts } from "@/lib/guided";
import { ContentNoteGate } from "@/components/ContentNoteGate";
import { DEFAULT_ESSAY_MAX_WORDS, wordTarget } from "@/lib/words";
import { formatHours } from "@/lib/hours";
import { card, secondaryButton } from "@/components/ui";

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" }).format(
    new Date(iso),
  );
}

export default async function AssignmentPage({ params }: { params: Promise<{ assignmentId: string }> }) {
  const { assignmentId } = await params;
  const profile = await requireProfile();
  const supabase = await createServerClient();

  const { data: assignment } = await supabase
    .from("assignments")
    .select("id, module_id, title, kind, instructions, due_on, published, min_words, max_words, prompts, credit_minutes, content_note")
    .eq("id", assignmentId)
    .maybeSingle();
  if (!assignment) notFound();
  const maxWords = assignment.max_words ?? (assignment.kind === "essay" ? DEFAULT_ESSAY_MAX_WORDS : null);
  const { data: mod } = await supabase.from("modules").select("id, number, title, opens_on, program").eq("id", assignment.module_id).maybeSingle();
  if (!mod) notFound();
  const opensOn = (await moduleDates(supabase, profile.id)).get(mod.id) ?? null;
  if (!canOpenModule({ ...mod, opens_on: opensOn }, profile, todayInSchoolTz(new Date()))) notFound();

  // One path per module: a lecture quiz not yet passed locks the steps after it, assignments included.
  if (!isStaffRole(profile.role)) {
    const [{ data: lessons }, { data: tasks }, { data: progress }, { data: quizRows }] = await Promise.all([
      supabase.from("lessons").select("id, sort").eq("module_id", mod.id).eq("published", true),
      supabase.from("assignments").select("id, sort").eq("module_id", mod.id).eq("published", true),
      supabase.from("lesson_progress").select("lesson_id").eq("user_id", profile.id),
      supabase.from("lesson_quiz_questions").select("lesson_id"),
    ]);
    const locked = lockedLessons(
      [...(lessons ?? []), ...(tasks ?? [])],
      new Set((quizRows ?? []).map((q) => q.lesson_id)),
      new Set((progress ?? []).map((p) => p.lesson_id)),
    );
    if (locked.has(assignment.id)) {
      return (
        <div className="flex flex-col gap-6">
          <Link href={`/app/training/${mod.id}`} className="text-brand underline-offset-4 hover:underline">
            ← Module {mod.number}: {mod.title}
          </Link>
          <h1 className="text-2xl font-medium text-brand">{assignment.title}</h1>
          <p className={card}>This opens when you pass the quiz on the lecture before it.</p>
          <Link href={`/app/training/${mod.id}`} className={`${secondaryButton} self-start`}>
            Back to the module
          </Link>
        </div>
      );
    }
  }

  const { data: mine } = await supabase
    .from("submissions")
    .select("id, assignment_id, body, answers, answer_feedback, status, feedback, created_at")
    .eq("assignment_id", assignment.id)
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false });
  const history = mine ?? [];
  const latest = latestByAssignment(history).get(assignment.id);
  const canSubmit = !latest || latest.status === "needs_revision";
  const prompts = assignment.kind === "guided" ? readPrompts(assignment.prompts) : [];
  const guided = prompts.length > 0;
  const lastAnswers = Object.fromEntries(readAnswers(history[0]?.answers).map((a) => [a.promptId, a.text]));
  const lastNotes = readAnswerNotes(history[0]?.answer_feedback);

  return (
    <div className="flex flex-col gap-6">
      <Link href={`/app/training/${mod.id}`} className="text-brand underline-offset-4 hover:underline">
        ← Module {mod.number}: {mod.title}
      </Link>
      <div>
        <p className="text-sm font-medium uppercase tracking-wide text-accent">
          {kindLabel(assignment.kind)}
        </p>
        <h1 className="text-2xl font-medium text-brand">{assignment.title}</h1>
      </div>
      <p className="text-ink/70">
        {[
          guided ? `${prompts.length} ${prompts.length === 1 ? "prompt" : "prompts"}` : wordTarget(assignment.min_words, maxWords),
          assignment.credit_minutes > 0 ? `${formatHours(assignment.credit_minutes)} hours toward your training once it passes` : null,
          assignment.due_on ? `Due ${formatDate(`${assignment.due_on}T12:00:00Z`)}` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>

      {latest && (
        <section className={`${card} flex flex-col gap-2 border-l-4 ${latest.status === "passed" ? "border-teal" : "border-accent"}`}>
          <p className="font-semibold text-brand">{SUBMISSION_LABEL[latest.status]}</p>
          {latest.feedback && (
            <p>
              <span className="font-medium">Teacher&rsquo;s note: </span>
              {latest.feedback}
            </p>
          )}
        </section>
      )}

      <ContentNoteGate note={assignment.content_note} backHref={`/app/training/${mod.id}`}>
        <div className="flex flex-col gap-6">
          {assignment.instructions && <div className={`${card} whitespace-pre-wrap leading-relaxed`}>{assignment.instructions}</div>}
          {canSubmit && guided && (
            <GuidedForm
              assignmentId={assignment.id}
              prompts={prompts}
              revision={latest?.status === "needs_revision"}
              previous={latest?.status === "needs_revision" ? lastAnswers : {}}
              notes={latest?.status === "needs_revision" ? lastNotes : {}}
            />
          )}
          {canSubmit && !guided && (
            <SubmitForm
              assignmentId={assignment.id}
              revision={latest?.status === "needs_revision"}
              kind={assignment.kind === "reading" ? "reading" : "essay"}
              minWords={assignment.min_words}
              maxWords={maxWords}
            />
          )}
        </div>
      </ContentNoteGate>

      {history.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">What you sent</h2>
          {history.map((s) => (
            <article key={s.id} className={`${card} flex flex-col gap-2`}>
              <p className="text-sm text-ink/70">
                {formatDate(s.created_at)} · {SUBMISSION_LABEL[s.status]}
              </p>
              <SentWork body={s.body} answers={s.answers} notes={s.answer_feedback} />
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

/** What was sent: a guided reflection prompt by prompt, with any note the teacher left on an answer. */
function SentWork({ body, answers, notes }: { body: string; answers: unknown; notes: unknown }) {
  const list = readAnswers(answers);
  if (list.length === 0) return <p className="whitespace-pre-wrap">{body}</p>;
  const byPrompt = readAnswerNotes(notes);
  return (
    <div className="flex flex-col gap-4">
      {list.map((a) => (
        <div key={a.promptId} className="flex flex-col gap-1">
          <p className="whitespace-pre-wrap font-medium text-brand">{a.prompt}</p>
          <p className="whitespace-pre-wrap">{a.text}</p>
          {byPrompt[a.promptId] && (
            <p className="rounded-xl border-l-4 border-accent bg-sand-light p-3 text-sm">
              <span className="font-medium">Teacher&rsquo;s note: </span>
              {byPrompt[a.promptId]}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
