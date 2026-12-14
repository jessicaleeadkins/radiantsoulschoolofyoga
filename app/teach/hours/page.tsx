import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { LOG_KINDS } from "@/lib/practice";
import ReviewRow from "./ReviewRow";
import { reviewLog } from "./actions";

export default async function ConfirmHoursPage() {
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
    ? await supabase.from("profiles").select("id, full_name").in("id", userIds)
    : { data: [] };
  const nameOf = new Map((people ?? []).map((p) => [p.id, p.full_name ?? "Student"]));
  const kindLabel = new Map<string, string>(LOG_KINDS.map((k) => [k.value, k.label]));

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-8">
      <div>
        <Link href="/teach" className="text-brand underline">
          Today
        </Link>
        <h1 className="mt-2 text-3xl font-semibold text-brand-dark">Hours to confirm</h1>
      </div>
      {!logs?.length ? (
        <p>All caught up. Nothing waiting.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {logs.map((log) => (
            <ReviewRow
              key={log.id}
              log={{
                id: log.id,
                student: `${nameOf.get(log.user_id) ?? "Student"} (${log.program})`,
                kind: kindLabel.get(log.kind) ?? log.kind,
                minutes: log.minutes,
                loggedOn: log.logged_on,
                note: log.note,
              }}
              categories={(categories ?? []).filter((c) => c.program === log.program)}
              action={reviewLog}
            />
          ))}
        </ul>
      )}
    </main>
  );
}
