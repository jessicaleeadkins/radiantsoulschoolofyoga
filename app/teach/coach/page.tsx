import Link from "next/link";
import { createServerClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { SubNav, REVIEW_PAGES } from "@/components/SubNav";
import { CoachHistory } from "@/components/CoachHistory";
import { modeLabel } from "@/lib/coach";
import { HISTORY_PAGE, historyHref, isHistoryKind, pageNumber } from "@/lib/coach-history";
import { cardFlush, field, muted, pageTitle, secondaryButton } from "@/components/ui";

/**
 * Cue Coach practices for teachers: everyone's, newest first, or one student's whole history.
 * Teachers see trainees and graduates; admins also see people who use the Coach outside a training.
 */
export default async function TeachCoachPage({ searchParams }: { searchParams: Promise<{ student?: string; kind?: string; page?: string }> }) {
  await requireStaff();
  const { student: asked, kind, page: askedPage } = await searchParams;
  const student = asked && /^[0-9a-f-]{36}$/i.test(asked) ? asked : null;
  const page = pageNumber(askedPage);
  const supabase = await createServerClient();
  const from = (page - 1) * HISTORY_PAGE;
  const [{ data: enrolled }, { data: sessions, count }] = await Promise.all([
    supabase.from("training_enrolments").select("user_id"),
    student
      ? Promise.resolve({ data: null, count: null })
      : supabase
          .from("coach_sessions")
          .select("id, user_id, mode, style, pose, score, depth, created_at, teacher_note", { count: "exact" })
          .eq("status", "done")
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, from + HISTORY_PAGE - 1),
  ]);
  const inTraining = new Set((enrolled ?? []).map((e) => e.user_id));
  const ids = [...new Set([...inTraining, ...(sessions ?? []).map((s) => s.user_id), ...(student ? [student] : [])])];
  const { data: people } = ids.length
    ? await supabase.from("profiles").select("id, full_name, email").in("id", ids).order("full_name")
    : { data: [] };
  const name = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email || "Someone"]));
  const choices = (people ?? []).filter((p) => inTraining.has(p.id) || p.id === student);
  const pages = Math.max(1, Math.ceil((count ?? 0) / HISTORY_PAGE));

  return (
    <div className="flex flex-col gap-5">
      <SubNav label="Review" items={REVIEW_PAGES} current="/teach/coach" />
      <div>
        <h1 className={pageTitle}>{student ? `${name.get(student) ?? "Student"}: Cue Coach` : "Cue Coach practices"}</h1>
        <p className={muted}>
          {student
            ? "Their whole history. Open a practice to see the scorecard and leave a note."
            : "Choose a student to see their progress and whole history, or open a practice to see the scorecard and leave a note. Practice minutes are in Hours for approval."}
        </p>
      </div>
      <form className="flex gap-2">
        <select name="student" defaultValue={student ?? ""} aria-label="Student" className={`${field} min-w-0 flex-1`}>
          <option value="">All students</option>
          {choices.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name || p.email}
            </option>
          ))}
        </select>
        <button type="submit" className="min-h-12 rounded-xl bg-brand px-5 font-medium text-white">
          Show
        </button>
      </form>
      {student ? (
        <CoachHistory
          userId={student}
          kind={isHistoryKind(kind) ? kind : null}
          page={page}
          base={`/teach/coach?student=${student}`}
          open="/teach/coach"
          own={false}
        />
      ) : (sessions ?? []).length === 0 ? (
        <p className={muted}>{page > 1 ? "No more practices." : "No practices yet."}</p>
      ) : (
        <ul className={`${cardFlush} divide-y divide-sand-light`}>
          {(sessions ?? []).map((s) => (
            <li key={s.id}>
              <Link href={`/teach/coach/${s.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-sand-light">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand-light font-semibold text-brand">
                  {typeof s.score === "number" ? s.score : "·"}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    {name.get(s.user_id) ?? "Someone"}
                    {!inTraining.has(s.user_id) && <span className="font-normal text-ink/60"> · not in a training</span>}
                  </span>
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
      {!student && pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link href={historyHref("/teach/coach", null, page - 1)} className={secondaryButton}>
              Newer
            </Link>
          ) : (
            <span />
          )}
          <span className={muted}>
            Page {page} of {pages}
          </span>
          {page < pages ? (
            <Link href={historyHref("/teach/coach", null, page + 1)} className={secondaryButton}>
              Older
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
