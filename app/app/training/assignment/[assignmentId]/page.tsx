import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { isModuleOpen, latestByAssignment, SUBMISSION_LABEL } from "@/lib/training";
import { todayInSchoolTz } from "@/lib/practice";
import { SubmitForm } from "./SubmitForm";
import { card } from "@/components/ui";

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
    .select("id, module_id, title, instructions, due_on, published")
    .eq("id", assignmentId)
    .maybeSingle();
  if (!assignment) notFound();
  const { data: mod } = await supabase.from("modules").select("id, number, title, opens_on, program").eq("id", assignment.module_id).maybeSingle();
  if (!mod || mod.program !== profile.program || !isModuleOpen(mod.opens_on, todayInSchoolTz(new Date()))) notFound();

  const { data: mine } = await supabase
    .from("submissions")
    .select("id, assignment_id, body, status, feedback, created_at")
    .eq("assignment_id", assignment.id)
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false });
  const history = mine ?? [];
  const latest = latestByAssignment(history).get(assignment.id);
  const canSubmit = !latest || latest.status === "needs_revision";

  return (
    <div className="flex flex-col gap-6">
      <Link href={`/app/training/${mod.id}`} className="text-brand underline-offset-4 hover:underline">
        ← Module {mod.number}: {mod.title}
      </Link>
      <h1 className="text-3xl font-semibold">{assignment.title}</h1>
      {assignment.due_on && <p className="text-accent">Due {formatDate(`${assignment.due_on}T12:00:00Z`)}</p>}
      {assignment.instructions && <div className={`${card} whitespace-pre-wrap`}>{assignment.instructions}</div>}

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

      {canSubmit && <SubmitForm assignmentId={assignment.id} revision={latest?.status === "needs_revision"} />}

      {history.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">What you sent</h2>
          {history.map((s) => (
            <article key={s.id} className={`${card} flex flex-col gap-2`}>
              <p className="text-sm text-ink/70">
                {formatDate(s.created_at)} · {SUBMISSION_LABEL[s.status]}
              </p>
              <p className="whitespace-pre-wrap">{s.body}</p>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
