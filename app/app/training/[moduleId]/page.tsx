import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadTraining } from "@/lib/training-data";
import { todayInSchoolTz } from "@/lib/practice";
import { nextLesson, SUBMISSION_LABEL } from "@/lib/training";
import { ProgressBar } from "@/components/ProgressBar";
import { card, mainButton } from "@/components/ui";

const KIND_LABEL: Record<string, string> = {
  youtube: "Virtual class",
  canva: "On-demand lecture",
  reading: "Reading",
  link: "Resource",
};

export default async function ModulePage({ params }: { params: Promise<{ moduleId: string }> }) {
  const { moduleId } = await params;
  const profile = await requireProfile();
  if (!profile.program) notFound();

  const supabase = await createServerClient();
  const training = await loadTraining(supabase, profile.id, profile.program, todayInSchoolTz(new Date()));
  const mod = training.modules.find((m) => m.id === moduleId);
  if (!mod || !mod.open) notFound();

  const next = nextLesson(mod.lessons, training.doneIds);

  return (
    <div className="flex flex-col gap-6">
      <Link href="/app/training" className="text-brand underline-offset-4 hover:underline">
        ← My Training
      </Link>
      <div>
        <p className="text-sm font-medium uppercase tracking-wide text-accent">Module {mod.number}</p>
        <h1 className="text-3xl font-semibold">{mod.title}</h1>
      </div>
      <ProgressBar done={mod.progress.done} total={mod.progress.total} label="Module progress" />

      {next && (
        <Link href={`/app/training/lesson/${next.id}`} className={mainButton}>
          {mod.progress.done === 0 ? "Start" : "Continue"}: {next.title}
        </Link>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Lessons</h2>
        {mod.lessons.length === 0 && <p>Lessons for this module are on their way.</p>}
        <ul className="flex flex-col gap-2">
          {mod.lessons.map((l) => {
            const done = training.doneIds.has(l.id);
            return (
              <li key={l.id}>
                <Link
                  href={`/app/training/lesson/${l.id}`}
                  className={`${card} flex items-center gap-4 py-4 hover:ring-2 hover:ring-accent`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${done ? "border-teal bg-teal text-white" : "border-sand"}`}
                  >
                    {done ? "✓" : ""}
                  </span>
                  <span className="flex-1">
                    <span className="block font-medium text-brand">{l.title}</span>
                    <span className="text-sm text-ink/70">
                      {KIND_LABEL[l.kind] ?? "Lesson"}
                      {done ? " · Done" : ""}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {mod.assignments.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">Readings & reflections</h2>
          <ul className="flex flex-col gap-2">
            {mod.assignments.map((a) => {
              const status = training.latest.get(a.id)?.status;
              return (
                <li key={a.id}>
                  <Link href={`/app/training/assignment/${a.id}`} className={`${card} block py-4 hover:ring-2 hover:ring-accent`}>
                    <span className="block font-medium text-brand">{a.title}</span>
                    <span className="text-sm text-ink/70">
                      {a.kind === "reading" ? "Reading" : "Reflective essay"} · {status ? SUBMISSION_LABEL[status] : "Not started"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
