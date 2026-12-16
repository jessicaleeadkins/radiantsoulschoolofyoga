import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { SubNav, REVIEW_PAGES } from "@/components/SubNav";
import { modeLabel } from "@/lib/coach";
import { cardFlush, field, muted, pageTitle } from "@/components/ui";

/** Teachers see trainees' Cue Coach practices, newest first, and can filter to one student. */
export default async function TeachCoachPage({ searchParams }: { searchParams: Promise<{ student?: string }> }) {
  await requireStaff();
  const { student } = await searchParams;
  const supabase = await createServerClient();
  let query = supabase
    .from("coach_sessions")
    .select("id, user_id, mode, style, pose, score, depth, created_at, teacher_note")
    .eq("status", "done")
    .order("created_at", { ascending: false })
    .limit(100);
  if (student) query = query.eq("user_id", student);
  const [{ data: sessions }, { data: people }] = await Promise.all([
    query,
    supabase.from("profiles").select("id, full_name, email, level").in("level", ["trainee", "alumni"]).order("full_name"),
  ]);
  const name = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email]));

  return (
    <div className="flex flex-col gap-5">
      <SubNav label="Review" items={REVIEW_PAGES} current="/teach/coach" />
      <div>
        <h1 className={pageTitle}>Cue Coach practices</h1>
        <p className={muted}>Open one to see the scorecard and leave the student a note. Their practice minutes are in Hours for approval.</p>
      </div>
      <form className="flex gap-2">
        <select name="student" defaultValue={student ?? ""} aria-label="Student" className={`${field} min-w-0 flex-1`}>
          <option value="">All students</option>
          {(people ?? []).map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name || p.email}
            </option>
          ))}
        </select>
        <button type="submit" className="min-h-12 rounded-xl bg-brand px-5 font-medium text-white">
          Show
        </button>
      </form>
      {(sessions ?? []).length === 0 ? (
        <p className={muted}>No practices yet.</p>
      ) : (
        <ul className={`${cardFlush} divide-y divide-sand-light`}>
          {(sessions ?? []).map((s) => (
            <li key={s.id}>
              <Link href={`/teach/coach/${s.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-sand-light">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand-light font-semibold text-brand">
                  {typeof s.score === "number" ? s.score : "·"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{name.get(s.user_id) ?? "Someone"}</span>
                  <span className="block truncate text-sm text-ink/60">
                    {s.pose || modeLabel(s.mode)} · {s.style} · {s.depth}HR ·{" "}
                    {new Date(s.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" })}
                    {s.teacher_note ? " · noted" : ""}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
