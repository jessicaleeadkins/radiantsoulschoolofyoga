import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { ContactedToggle } from "./ContactedToggle";
import { cardFlush, muted, pageTitle } from "@/components/ui";

export const metadata = { title: "Interested in teacher training" };

const PROGRAM: Record<string, string> = { "200HR": "Radiance 200-hour", "300HR": "Embodiment 300-hour" };

/** Everyone who asked about teacher training, newest first, with who has been contacted. */
export default async function InterestPage() {
  await requireStaff();
  const supabase = await createServerClient();
  const { data: rows } = await supabase.from("ytt_interest").select("user_id, program, created_at, contacted_at").order("created_at", { ascending: false });
  const ids = (rows ?? []).map((r) => r.user_id);
  const { data: people } = ids.length
    ? await supabase.from("profiles").select("id, full_name, email, level").in("id", ids)
    : { data: [] as { id: string; full_name: string | null; email: string | null; level: string }[] };
  const who = new Map((people ?? []).map((p) => [p.id, p]));
  const waiting = (rows ?? []).filter((r) => !r.contacted_at).length;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className={pageTitle}>Interested in teacher training</h1>
        <p className={muted}>
          {rows?.length ? `${waiting} waiting for a hello. ` : ""}People join this list from Home, the teacher training page, or an invitation in their
          bell. Reach out personally, then tick Contacted.
        </p>
      </div>
      {(rows ?? []).length === 0 ? (
        <p>No one yet. Members are invited automatically after 8 live classes or 2 months.</p>
      ) : (
        <ul className={`${cardFlush} divide-y divide-sand-light`}>
          {(rows ?? []).map((r) => {
            const p = who.get(r.user_id);
            const name = p?.full_name || p?.email || "Someone";
            return (
              <li key={r.user_id} className="flex items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{name}</span>
                  <span className="block truncate text-sm text-ink/60">
                    {PROGRAM[r.program] ?? r.program}
                    {p?.email ? ` · ${p.email}` : ""}
                    {p?.level ? ` · ${p.level}` : ""} ·{" "}
                    {new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" })}
                  </span>
                </span>
                <ContactedToggle userId={r.user_id} name={name} initial={Boolean(r.contacted_at)} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
