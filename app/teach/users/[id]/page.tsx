import Link from "next/link";
import { formatPhone } from "@/lib/phone";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadHours } from "@/lib/hours-data";
import { loadTraining } from "@/lib/training-data";
import { formatHours, LOG_STATUS_LABEL } from "@/lib/hours";
import { todayInSchoolTz, LOG_KIND_LABEL } from "@/lib/practice";
import { trainingInfo } from "@/lib/trainings-data";
import { SUBMISSION_LABEL, nextLesson, summarizeAssignments } from "@/lib/training";
import { HomeDashboard } from "@/components/HomeDashboard";
import { CategoryBars } from "@/components/CategoryBars";
import { TrainingOverview } from "@/components/TrainingOverview";
import { card } from "@/components/ui";
import { ViewAsButton } from "@/components/ViewAsButton";
import { canViewAs } from "@/lib/view-as";

// A summary of what this person sees, using the admin's own session, and the way into View as.
export default async function ViewAsStudent({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ viewas?: string }>;
}) {
  const { id } = await params;
  const { viewas } = await searchParams;
  const me = await requireAdmin();
  const supabase = await createServerClient();
  const { data: person } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (!person) notFound();

  const today = todayInSchoolTz(new Date());
  const enrolled = person.program && (person.level === "trainee" || person.level === "alumni");
  const program = person.program;
  const info = await trainingInfo(program);

  const [hours, training, logs, subs, assignments] = await Promise.all([
    program ? loadHours(supabase, person.id, program) : Promise.resolve(null),
    enrolled && program ? loadTraining(supabase, person.id, program, today) : Promise.resolve(null),
    supabase.from("practice_logs").select("id, kind, minutes, logged_on, status").eq("user_id", person.id).order("logged_on", { ascending: false }).limit(10),
    supabase.from("submissions").select("id, assignment_id, status, created_at").eq("user_id", person.id).order("created_at", { ascending: false }).limit(10),
    supabase.from("assignments").select("id, title"),
  ]);
  const assignmentTitle = new Map((assignments.data ?? []).map((a) => [a.id, a.title]));
  const kindLabel = new Map<string, string>(Object.entries(LOG_KIND_LABEL));
  const name = person.full_name || person.email || "this student";
  let continueLesson = null;
  for (const m of training?.modules.filter((x) => x.open) ?? []) {
    const next = nextLesson(m.lessons, training!.doneIds);
    if (next) {
      continueLesson = { lessonId: next.id, lessonTitle: next.title, moduleNumber: m.number, done: m.progress.done, total: m.progress.total };
      break;
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <Link href="/teach/users" className="text-brand underline-offset-4 hover:underline">
        ← People
      </Link>

      <section className="flex flex-col gap-3">
        <h1 className="text-2xl font-medium text-brand">
          {name}
          {person.is_demo && <span className="ml-2 align-middle text-sm font-medium text-accent">Demo</span>}
        </h1>
        <p className="text-ink/70">
          {person.email} · {person.level}
          {program ? ` · ${info.name || program}` : ""} · role: {person.role}
        </p>
        <p className="text-ink/70">
          {person.phone ? (
            <a href={`tel:${person.phone}`} className="text-brand underline underline-offset-4">
              {formatPhone(person.phone)}
            </a>
          ) : (
            "No phone"
          )}
          {" · "}
          {person.email_verified_at ? "Email verified" : "Email not verified yet"}
        </p>
        {canViewAs(me, person) && (
          <ViewAsButton targetId={person.id} name={name} returnTo={`/teach/users/${person.id}`} isDemo={person.is_demo} problem={viewas} />
        )}
      </section>

      <section aria-label="Their home screen" className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Their home screen</h2>
        <div inert className={`${card} pointer-events-none`}>
          <HomeDashboard
            level={person.level}
            firstName={person.full_name?.split(" ")[0] ?? null}
            announcement={null}
            nextClass={null}
            continueLesson={continueLesson}
            hours={hours && program && info.requiredMinutes > 0 ? { total: hours.totalMinutes, required: info.requiredMinutes } : null}
            assignments={training ? summarizeAssignments(training.modules.filter((m) => m.open).flatMap((m) => m.assignments), training.latest) : null}
            recentClasses={[]}
          />
        </div>
      </section>

      {hours && program && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">
            Hours: {formatHours(hours.totalMinutes)}{info.requiredMinutes > 0 ? ` of ${info.requiredMinutes / 60}` : ""}
          </h2>
          <CategoryBars categories={hours.categories} />
        </section>
      )}

      {training && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-medium">Their training</h2>
          <TrainingOverview modules={training.modules} moduleHref={(m) => `/teach/users/${person.id}/modules/${m}`} />
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Recent practice logs</h2>
        {(logs.data ?? []).length === 0 ? (
          <p>None yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {(logs.data ?? []).map((l) => (
              <li key={l.id} className={card}>
                {l.logged_on} · {kindLabel.get(l.kind) ?? l.kind} · {l.minutes} min · {LOG_STATUS_LABEL[l.status]}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Recent assignments</h2>
        {(subs.data ?? []).length === 0 ? (
          <p>None yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {(subs.data ?? []).map((s) => (
              <li key={s.id} className={card}>
                {assignmentTitle.get(s.assignment_id) ?? "Assignment"} · {SUBMISSION_LABEL[s.status]}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
