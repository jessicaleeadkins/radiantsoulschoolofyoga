import Link from "next/link";
import { requireProfile, isStaffRole } from "@/lib/auth";
import { kindLabel } from "@/lib/guided";
import { createServerClient } from "@/lib/supabase/server";
import { loadTraining } from "@/lib/training-data";
import { todayInSchoolTz } from "@/lib/practice";
import { PROGRAMS } from "@/lib/programs";
import { SUBMISSION_LABEL, opensLabel, summarizeAssignments } from "@/lib/training";
import { card, mainButton } from "@/components/ui";

const STATUS_STYLE: Record<string, string> = {
  passed: "bg-teal text-white",
  submitted: "bg-sand text-ink",
  needs_revision: "bg-accent text-white",
};

export default async function MyAssignments() {
  const profile = await requireProfile();
  const enrolled = profile.program && (profile.level === "trainee" || profile.level === "alumni");

  if (!enrolled || !profile.program) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-2xl font-medium text-brand">My Assignments</h1>
        <p>
          {isStaffRole(profile.role)
            ? "Assignments show here for enrolled students. To see a student's, open Teach, then Users, then View as."
            : "Your readings and reflections open here once you're enrolled in Radiance (200HR) or Embodiment (300HR)."}
        </p>
        <Link href="/app" className={mainButton}>
          Back to home
        </Link>
      </div>
    );
  }

  const supabase = await createServerClient();
  const training = await loadTraining(supabase, profile.id, profile.program, todayInSchoolTz(new Date()));
  const open = training.modules.filter((m) => m.open);
  const upcoming = training.modules.find((m) => !m.open);
  const summary = summarizeAssignments(
    open.flatMap((m) => m.assignments),
    training.latest,
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-accent">{PROGRAMS[profile.program].name}</p>
        <h1 className="text-2xl font-medium text-brand">My Assignments</h1>
      </div>

      {summary.total > 0 ? (
        <p className="text-lg">
          {summary.passed} of {summary.total} passed
          {summary.needsRevision > 0 && ` · ${summary.needsRevision} need${summary.needsRevision === 1 ? "s" : ""} a revision`}
          {summary.waiting > 0 && ` · ${summary.waiting} with your teacher`}
        </p>
      ) : (
        <p>Your first readings and reflections appear here when Module 1 opens.</p>
      )}

      {open.map((m) => (
        <section key={m.id} aria-labelledby={`module-${m.id}`} className="flex flex-col gap-3">
          <h2 id={`module-${m.id}`} className="text-lg font-medium text-brand">
            <span className="block text-sm font-medium uppercase tracking-wide text-accent">Module {m.number}</span>
            {m.title}
          </h2>
          {m.assignments.length === 0 ? (
            <p className="text-ink/70">No readings or reflections in this module.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {m.assignments.map((a) => {
                const status = training.latest.get(a.id)?.status;
                return (
                  <li key={a.id}>
                    <Link
                      href={`/app/training/assignment/${a.id}`}
                      className={`${card} flex items-center justify-between gap-4 hover:ring-2 hover:ring-accent`}
                    >
                      <span className="flex flex-col">
                        <span className="text-sm text-ink/70">{kindLabel(a.kind)}</span>
                        <span className="font-semibold">{a.title.replace(/^(Reading|Reflection): /, "")}</span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-sm ${status ? STATUS_STYLE[status] : "bg-cream text-ink ring-1 ring-sand"}`}
                      >
                        {status ? SUBMISSION_LABEL[status] : "Not started"}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ))}

      {upcoming && (
        <p className="text-ink/70">
          Next: Module {upcoming.number}, {upcoming.title} · {opensLabel(upcoming.opens_on)}
        </p>
      )}
    </div>
  );
}
