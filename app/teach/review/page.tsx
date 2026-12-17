import { SubNav, REVIEW_PAGES } from "@/components/SubNav";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { ReviewCard, type PendingSubmission } from "@/app/teach/review/ReviewCard";
import { mainButton } from "@/components/ui";
import { readAnswers } from "@/lib/guided";

export default async function ReviewPage() {
  await requireStaff();
  const supabase = await createServerClient();
  const { data: subs } = await supabase
    .from("submissions")
    .select("id, assignment_id, user_id, body, answers, created_at")
    .eq("status", "submitted")
    .order("created_at");

  const list = subs ?? [];
  const [people, assignments, modules] = await Promise.all([
    list.length
      ? supabase.from("profiles").select("id, full_name, email, is_demo").in("id", [...new Set(list.map((s) => s.user_id))])
      : Promise.resolve({ data: [] as { id: string; full_name: string | null; email: string | null; is_demo: boolean }[] }),
    supabase.from("assignments").select("id, title, module_id, kind"),
    supabase.from("modules").select("id, program, number"),
  ]);
  const nameOf = new Map((people.data ?? []).map((p) => [p.id, `${p.full_name || p.email || "Student"}${p.is_demo ? " (demo)" : ""}`]));
  const assignmentOf = new Map((assignments.data ?? []).map((a) => [a.id, a]));
  const moduleOf = new Map((modules.data ?? []).map((m) => [m.id, `${m.program} Module ${m.number}`]));
  const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });

  const items: PendingSubmission[] = list.map((s) => {
    const a = assignmentOf.get(s.assignment_id);
    return {
      id: s.id,
      student: nameOf.get(s.user_id) ?? "Student",
      assignment: a?.title ?? "Assignment",
      kind: a?.kind ?? "essay",
      module: a ? (moduleOf.get(a.module_id) ?? "") : "",
      body: s.body,
      answers: readAnswers(s.answers),
      sentOn: fmt.format(new Date(s.created_at)),
    };
  });

  return (
    <div className="flex flex-col gap-6">
      <SubNav label="Review" items={REVIEW_PAGES} current="/teach/review" />
      <h1 className="text-2xl font-medium text-brand">Work to review</h1>
      {items.length === 0 ? (
        <>
          <p>All caught up. Nothing is waiting.</p>
          <Link href="/teach" className={mainButton}>
            Back to today
          </Link>
        </>
      ) : (
        <ul className="flex flex-col gap-4">
          {items.map((i) => (
            <ReviewCard key={i.id} item={i} />
          ))}
        </ul>
      )}
    </div>
  );
}
