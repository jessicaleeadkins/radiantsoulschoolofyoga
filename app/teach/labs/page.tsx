import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { easternToday } from "@/lib/pricing";
import { LAB_DEFAULT_MINUTES, labLength } from "@/lib/labs";
import { LabForm } from "@/app/teach/labs/LabForms";
import { labOptions } from "@/app/teach/labs/data";
import { card, cardFlush, muted, pageTitle, sectionTitle } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { SubNav, REVIEW_PAGES } from "@/components/SubNav";

export const metadata = { title: "Asana Labs" };

const day = (d: string) =>
  new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

/** Asana Labs: make one, then tick off the students who came. Their hours update straight away. */
export default async function LabsPage() {
  await requireStaff();
  const supabase = await createServerClient();
  const [{ data: labs }, options] = await Promise.all([
    supabase.from("session_blocks").select("id, title, held_on, minutes, guests").eq("block_type", "asana_lab").order("held_on", { ascending: false }).limit(100),
    labOptions(supabase),
  ]);
  const ids = (labs ?? []).map((l) => l.id);
  const [{ data: present }, { data: counts }] = ids.length
    ? await Promise.all([
        supabase.from("attendance").select("block_id").in("block_id", ids),
        supabase.from("block_categories").select("block_id, program").in("block_id", ids),
      ])
    : [{ data: [] }, { data: [] }];
  const presentBy = new Map<string, number>();
  for (const a of present ?? []) presentBy.set(a.block_id, (presentBy.get(a.block_id) ?? 0) + 1);
  const trainingsBy = new Map<string, string[]>();
  for (const c of counts ?? []) trainingsBy.set(c.block_id, [...(trainingsBy.get(c.block_id) ?? []), options.names.get(c.program) ?? c.program]);
  const first = options.trainings[0]?.code;

  return (
    <div className="flex flex-col gap-6">
      <SubNav label="Review" items={REVIEW_PAGES} current="/teach/labs" />
      <div>
        <h1 className={pageTitle}>Asana Labs</h1>
        <p className={muted}>
          Make a lab, then tick off the students who came in person. Each one gets the lab&rsquo;s length in their hours straight away.
        </p>
      </div>

      <section className={`${card} flex flex-col gap-3`} aria-labelledby="new-lab">
        <h2 id="new-lab" className={sectionTitle}>
          New Asana Lab
        </h2>
        {options.trainings.length === 0 ? (
          <p className={muted}>Add hours categories to a training first (Curriculum → Trainings).</p>
        ) : (
          <LabForm
            initial={{
              title: "Asana Lab",
              heldOn: easternToday(),
              minutes: LAB_DEFAULT_MINUTES,
              trainings: first ? [first] : [],
              cohortId: null,
              guests: 0,
              note: null,
            }}
            trainings={options.trainings}
            cohorts={options.cohorts}
          />
        )}
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="past-labs">
        <h2 id="past-labs" className={sectionTitle}>
          Labs
        </h2>
        {(labs ?? []).length === 0 ? (
          <p className={`${card} ${muted}`}>No labs yet.</p>
        ) : (
          <ul className={`${cardFlush} divide-y divide-sand-light`}>
            {(labs ?? []).map((l) => (
              <li key={l.id}>
                <Link href={`/teach/labs/${l.id}`} className="flex items-center gap-3 px-5 py-4 hover:bg-cream">
                  <span className="flex-1">
                    <span className="block font-medium text-brand">{l.title}</span>
                    <span className={muted}>
                      {day(l.held_on)} · {labLength(l.minutes)} · {(trainingsBy.get(l.id) ?? []).join(", ")}
                    </span>
                  </span>
                  <span className="text-right text-sm">
                    <span className="block font-medium text-teal">{presentBy.get(l.id) ?? 0} present</span>
                    {l.guests > 0 && <span className={muted}>+{l.guests} guests</span>}
                  </span>
                  <Icon name="chevron" className="h-5 w-5 text-ink/40" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
