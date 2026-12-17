import Link from "next/link";
import type { ReactNode } from "react";
import { kindLabel } from "@/lib/guided";
import { modulePath, SUBMISSION_LABEL } from "@/lib/training";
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
  description?: string | null;
  progress: { done: number; total: number };
  lessons: { id: string; title: string; kind: string; sort: number; summary?: string | null }[];
  locked?: Set<string>;
  assignments: { id: string; title: string; kind: string; sort: number }[];
};

/**
 * One module as a student sees it: lessons and assignments as one path, in the order the teacher set.
 * With `readOnly` (an admin's View as), nothing links or acts: rows show the student's own progress and statuses.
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
  const path = modulePath(mod.lessons, mod.assignments);
  const stepDone = (step: (typeof path)[number]) =>
    step.type === "lesson" ? doneIds.has(step.item.id) : ["submitted", "passed"].includes(latest.get(step.item.id)?.status ?? "");
  // Where "Continue" goes: the first open step not yet done.
  const next = path.find((step) => !locked.has(step.item.id) && !stepDone(step)) ?? null;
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
        {mod.description && <p className="mt-2 whitespace-pre-line text-ink/80">{mod.description}</p>}
      </div>
      <ProgressBar done={mod.progress.done} total={mod.progress.total} label="Module progress" />

      {next && !readOnly && (
        <Link href={`/app/training/${next.type}/${next.item.id}`} className={mainButton}>
          {mod.progress.done === 0 ? "Start" : "Continue"}: {next.item.title}
        </Link>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Your path</h2>
        {path.length === 0 && <p>Lessons for this module are on their way.</p>}
        <ol className="flex flex-col gap-2">
          {path.map((step) => {
            const id = step.item.id;
            const done = stepDone(step);
            const isLocked = locked.has(id);
            const hasQuiz = step.type === "lesson" && quizIds.has(id);
            let detail: string;
            if (step.type === "lesson") {
              detail = `${KIND_LABEL[step.item.kind] ?? "Lesson"}${hasQuiz ? (done ? " · Quiz passed" : " · Quiz") : done ? " · Done" : ""}`;
            } else {
              const status = latest.get(id)?.status;
              detail = `${kindLabel(step.item.kind)} · ${status ? SUBMISSION_LABEL[status] : "Not started"}`;
            }
            const summary = step.type === "lesson" ? step.item.summary : null;
            const body = (
              <>
                <span
                  aria-hidden="true"
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${done ? "border-teal bg-teal text-white" : "border-sand text-ink/40"}`}
                >
                  {done ? "✓" : isLocked ? <Icon name="lock" className="h-4 w-4" /> : step.type === "assignment" ? <Icon name="pen" className="h-4 w-4" /> : ""}
                </span>
                <span className="flex-1">
                  <span className={`block font-medium ${isLocked ? "text-ink/50" : "text-brand"}`}>{step.item.title}</span>
                  <span className="text-sm text-ink/70">{detail}</span>
                  {summary && <span className="mt-1 line-clamp-2 block text-sm text-ink/70">{summary}</span>}
                  {isLocked && <span className="mt-1 block text-xs text-accent">Opens when you pass the quiz before it</span>}
                </span>
              </>
            );
            return (
              <li key={id}>
                {isLocked ? (
                  <div className={`${card} flex items-start gap-4 py-4 opacity-80`}>{body}</div>
                ) : (
                  row(`/app/training/${step.type}/${id}`, `${card} flex items-start gap-4 py-4`, body)
                )}
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
