import Link from "next/link";
import { getTrainings } from "@/lib/trainings-data";
import { labelMap } from "@/lib/trainings";
import { isStaffRole, requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { groupReadings } from "@/lib/readings";
import { SectionTabs } from "@/components/SectionTabs";
import { ReadingList } from "@/components/ReadingList";
import { muted, pageTitle, sectionTitle } from "@/components/ui";

export const metadata = { title: "Reading library" };

/** The student manual, required books and recommended reading for your training. */
export default async function ReadingPage() {
  const me = await requireProfile();
  const supabase = await createServerClient();
  // Row-level security returns only the readings for this person's training (and the 200-hour ones for 300-hour students).
  const [{ data: readings }, { data: modules }] = await Promise.all([
    supabase.from("readings").select("id, title, author, url, kind, programs, module_id, note, sort").eq("published", true),
    supabase.from("modules").select("id, number"),
  ]);
  const moduleNumber = new Map((modules ?? []).map((m) => [m.id, m.number]));
  const groups = groupReadings(readings ?? []);
  const both = isStaffRole(me.role) || me.program === "300HR";
  const names = labelMap(await getTrainings(), true);

  return (
    <div className="flex flex-col gap-6">
      <SectionTabs group="training" current="/app/reading" />
      <div>
        <h1 className={pageTitle}>Reading library</h1>
        <p className={muted}>Your student manual and the books for your training. Links open in a new tab.</p>
      </div>
      {groups.length === 0 ? (
        <p>
          Your readings will appear here once your teachers add them.{" "}
          {isStaffRole(me.role) && (
            <Link href="/teach/reading" className="font-medium text-brand underline underline-offset-4">
              Add readings
            </Link>
          )}
        </p>
      ) : (
        groups.map((g) => (
          <section key={g.kind} className="flex flex-col gap-3" aria-label={g.label}>
            <h2 className={sectionTitle}>{g.label}</h2>
            <ReadingList items={g.items} moduleNumber={moduleNumber} showPrograms={both} programNames={names} />
          </section>
        ))
      )}
    </div>
  );
}
