import { SubNav, REVIEW_PAGES } from "@/components/SubNav";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { LOG_KINDS } from "@/lib/practice";
import { ReviewRow, type PendingLog } from "@/app/teach/hours/ReviewRow";
import { mainButton } from "@/components/ui";

export default async function HoursToConfirm() {
  await requireStaff();
  const supabase = await createServerClient();

  const [{ data: logs }, { data: categories }] = await Promise.all([
    supabase
      .from("practice_logs")
      .select("id, user_id, program, kind, minutes, logged_on, note")
      .eq("status", "pending")
      .order("created_at"),
    supabase.from("ya_categories").select("id, program, name, sort").order("sort"),
  ]);

  const userIds = [...new Set((logs ?? []).map((l) => l.user_id))];
  const { data: people } = userIds.length
    ? await supabase.from("profiles").select("id, full_name, email").in("id", userIds)
    : { data: [] };
  const nameOf = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email || "Student"]));
  const kindLabel = new Map<string, string>(LOG_KINDS.map((k) => [k.value, k.label]));

  const rows: PendingLog[] = (logs ?? []).map((l) => ({
    id: l.id,
    student: nameOf.get(l.user_id) ?? "Student",
    kind: kindLabel.get(l.kind) ?? l.kind,
    minutes: l.minutes,
    loggedOn: l.logged_on,
    note: l.note,
    categories: (categories ?? []).filter((c) => c.program === l.program).map((c) => ({ id: c.id, name: c.name })),
  }));

  return (
    <div className="flex flex-col gap-6">
      <SubNav label="Review" items={REVIEW_PAGES} current="/teach/hours" />
      <h1 className="text-2xl font-medium text-brand">Hours to confirm</h1>
      {rows.length === 0 ? (
        <>
          <p>All caught up. Nothing is waiting.</p>
          <Link href="/teach" className={mainButton}>
            Back to today
          </Link>
        </>
      ) : (
        <ul className="flex flex-col gap-4">
          {rows.map((log) => (
            <ReviewRow key={log.id} log={log} />
          ))}
        </ul>
      )}
    </div>
  );
}
