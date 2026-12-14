import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadHours } from "@/lib/hours-data";
import { loadTraining } from "@/lib/training-data";
import { formatHours } from "@/lib/hours";
import { todayInSchoolTz, LOG_KINDS } from "@/lib/practice";
import { PROGRAMS } from "@/lib/programs";
import { SUBMISSION_LABEL } from "@/lib/training";
import { HomeTiles } from "@/components/HomeTiles";
import { HoursRings } from "@/components/HoursRings";
import { TrainingOverview } from "@/components/TrainingOverview";
import { card } from "@/components/ui";

const LOG_STATUS: Record<string, string> = { pending: "Waiting for a teacher", approved: "Confirmed", rejected: "Not counted" };

// Read-only: shows what this student sees, using the admin's own session. Nothing here acts as them.
export default async function ViewAsStudent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin();
  const supabase = await createServerClient();
  const { data: person } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (!person) notFound();

  const today = todayInSchoolTz(new Date());
  const enrolled = person.program && (person.level === "trainee" || person.level === "alumni");
  const program = person.program;

  const [hours, training, logs, subs, assignments] = await Promise.all([
    program ? loadHours(supabase, person.id, program) : Promise.resolve(null),
    enrolled && program ? loadTraining(supabase, person.id, program, today) : Promise.resolve(null),
    supabase.from("practice_logs").select("id, kind, minutes, logged_on, status").eq("user_id", person.id).order("logged_on", { ascending: false }).limit(10),
    supabase.from("submissions").select("id, assignment_id, status, created_at").eq("user_id", person.id).order("created_at", { ascending: false }).limit(10),
    supabase.from("assignments").select("id, title"),
  ]);
  const assignmentTitle = new Map((assignments.data ?? []).map((a) => [a.id, a.title]));
  const kindLabel = new Map<string, string>(LOG_KINDS.map((k) => [k.value, k.label]));
  const name = person.full_name || person.email || "this student";

  return (
    <div className="flex flex-col gap-8">
      <div className="sticky top-0 z-10 -mx-5 flex flex-wrap items-center justify-between gap-3 bg-accent px-5 py-3 text-white">
        <p className="font-medium">Viewing as {name} (read-only)</p>
        <Link href="/teach/users" className="underline underline-offset-4">
          Back to Users
        </Link>
      </div>

      <section className="flex flex-col gap-2">
        <p className="text-ink/70">
          {person.email} · {person.level}
          {program ? ` · ${PROGRAMS[program].name}` : ""} · role: {person.role}
        </p>
      </section>

      <section aria-label="Their home screen" className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Their home screen</h2>
        <div inert className={`${card} pointer-events-none`}>
          <HomeTiles
            level={person.level}
            firstName={person.full_name?.split(" ")[0] ?? null}
            nextUp={null}
            totalMinutes={hours?.totalMinutes ?? 0}
            requiredMinutes={program ? PROGRAMS[program].requiredMinutes : 0}
          />
        </div>
      </section>

      {hours && program && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">
            Hours: {formatHours(hours.totalMinutes)} of {PROGRAMS[program].requiredMinutes / 60}
          </h2>
          <HoursRings categories={hours.categories} />
        </section>
      )}

      {training && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">Their training</h2>
          <TrainingOverview modules={training.modules} linkable={false} />
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Recent practice logs</h2>
        {(logs.data ?? []).length === 0 ? (
          <p>None yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {(logs.data ?? []).map((l) => (
              <li key={l.id} className={card}>
                {l.logged_on} · {kindLabel.get(l.kind) ?? l.kind} · {l.minutes} min · {LOG_STATUS[l.status]}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Recent assignments</h2>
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
