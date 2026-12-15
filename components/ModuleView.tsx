import Link from "next/link";
import type { ReactNode } from "react";
import { nextLesson, SUBMISSION_LABEL } from "@/lib/training";
import { ProgressBar } from "@/components/ProgressBar";
import { card, mainButton } from "@/components/ui";
import { Icon } from "@/components/Icon";

const KIND_LABEL: Record<string, string> = {
  youtube: "Virtual class",
  canva: "On-demand lecture",
  reading: "Reading",
  link: "Resource",
};

type Mod = {
  number: number;
  title: string;
  progress: { done: number; total: number };
  lessons: { id: string; title: string; kind: string; sort: number; summary?: string | null }[];
  locked?: Set<string>;
  assignments: { id: string; title: string; kind: string }[];
};

/**
 * One module as a student sees it. With `readOnly` (an admin's View as), nothing links or acts:
 * rows show the student's own progress and statuses.
 */
export function ModuleView({
  mod,
  doneIds,
  latest,
  quizIds = new Set<string>(),
  readOnly = false,
}: {
  mod: Mod;
  doneIds: Set<string>;
  latest: Map<string, { status: string }>;
  quizIds?: Set<string>;
  readOnly?: boolean;
}) {
  const locked = mod.locked ?? new Set<string>();
  const next = nextLesson(
    mod.lessons.filter((l) => !locked.has(l.id)),
    doneIds,
  );
  const row = (href: string, className: string, children: ReactNode) =>
    readOnly ? (
      <div className={className}>{children}</div>
    ) : (
      <Link href={href} className={`${className} hover:ring-2 hover:ring-accent`}>
        {children}
      </Link>
    );

  return (
    <>
      <div>
        <p className="text-sm font-medium uppercase tracking-wide text-accent">Module {mod.number}</p>
        <h1 className="text-2xl font-medium text-brand">{mod.title}</h1>
      </div>
      <ProgressBar done={mod.progress.done} total={mod.progress.total} label="Module progress" />

      {next && !readOnly && (
        <Link href={`/app/training/lesson/${next.id}`} className={mainButton}>
          {mod.progress.done === 0 ? "Start" : "Continue"}: {next.title}
        </Link>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Lessons</h2>
        {mod.lessons.length === 0 && <p>Lessons for this module are on their way.</p>}
        <ul className="flex flex-col gap-2">
          {mod.lessons.map((l) => {
            const done = doneIds.has(l.id);
            const isLocked = locked.has(l.id);
            const hasQuiz = quizIds.has(l.id);
            const body = (
              <>
                <span
                  aria-hidden="true"
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${done ? "border-teal bg-teal text-white" : "border-sand text-ink/40"}`}
                >
                  {done ? "✓" : isLocked ? <Icon name="lock" className="h-4 w-4" /> : ""}
                </span>
                <span className="flex-1">
                  <span className={`block font-medium ${isLocked ? "text-ink/50" : "text-brand"}`}>{l.title}</span>
                  <span className="text-sm text-ink/70">
                    {KIND_LABEL[l.kind] ?? "Lesson"}
                    {hasQuiz && (done ? " · Quiz passed" : " · Quiz")}
                    {done && !hasQuiz ? " · Done" : ""}
                  </span>
                  {l.summary && <span className="mt-1 line-clamp-2 block text-sm text-ink/70">{l.summary}</span>}
                  {isLocked && <span className="mt-1 block text-xs text-accent">Opens when you pass the quiz before it</span>}
                </span>
              </>
            );
            return (
              <li key={l.id}>
                {isLocked ? (
                  <div className={`${card} flex items-start gap-4 py-4 opacity-80`}>{body}</div>
                ) : (
                  row(`/app/training/lesson/${l.id}`, `${card} flex items-start gap-4 py-4`, body)
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {mod.assignments.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Readings & reflections</h2>
          <ul className="flex flex-col gap-2">
            {mod.assignments.map((a) => {
              const status = latest.get(a.id)?.status;
              return (
                <li key={a.id}>
                  {row(
                    `/app/training/assignment/${a.id}`,
                    `${card} block py-4`,
                    <>
                      <span className="block font-medium text-brand">{a.title}</span>
                      <span className="text-sm text-ink/70">
                        {a.kind === "reading" ? "Reading" : "Reflective essay"} · {status ? SUBMISSION_LABEL[status] : "Not started"}
                      </span>
                    </>,
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
