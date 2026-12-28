import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { labLength } from "@/lib/labs";
import { DeleteLab, LabForm, Roster, type RosterPerson } from "@/app/teach/labs/LabForms";
import { labOptions } from "@/app/teach/labs/data";
import { card, muted, pageTitle, sectionTitle } from "@/components/ui";

export const metadata = { title: "Asana Lab" };

/** One lab: who was there, and its details. */
export default async function LabPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireStaff();
  const supabase = await createServerClient();
  const { data: lab } = await supabase
    .from("session_blocks")
    .select("id, title, held_on, minutes, guests, note, cohort_id, block_type")
    .eq("id", id)
    .maybeSingle();
  if (!lab || lab.block_type !== "asana_lab") notFound();

  const [{ data: cats }, { data: present }, options] = await Promise.all([
    supabase.from("block_categories").select("program").eq("block_id", id),
    supabase.from("attendance").select("user_id").eq("block_id", id),
    labOptions(supabase),
  ]);
  const programs = (cats ?? []).map((c) => c.program);
  const presentIds = (present ?? []).map((a) => a.user_id);

  // The list: students in the lab's trainings now (only its group, when it has one), and anyone already marked present.
  let q = supabase.from("training_enrolments").select("user_id, cohort_id").in("training_code", programs.length ? programs : ["-"]).eq("status", "active");
  if (lab.cohort_id) q = q.eq("cohort_id", lab.cohort_id);
  const { data: enrolled } = await q;
  const ids = [...new Set([...(enrolled ?? []).map((e) => e.user_id), ...presentIds])];
  const cohortOf = new Map((enrolled ?? []).map((e) => [e.user_id, e.cohort_id]));
  const cohortName = new Map(options.cohorts.map((c) => [c.id, c.name]));
  const { data: profiles } = ids.length
    ? await supabase.from("profiles").select("id, full_name, email, disabled_at").in("id", ids)
    : { data: [] };
  const people: RosterPerson[] = (profiles ?? [])
    .filter((p) => !p.disabled_at || presentIds.includes(p.id))
    .map((p) => {
      const c = cohortOf.get(p.id);
      return { id: p.id, name: p.full_name?.trim() || p.email || "Student", group: c ? (cohortName.get(c) ?? null) : null };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="flex flex-col gap-6">
      <Link href="/teach/labs" className="text-brand underline-offset-4 hover:underline">
        ← Asana Labs
      </Link>
      <div>
        <h1 className={pageTitle}>{lab.title}</h1>
        <p className={muted}>
          {new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(
            new Date(`${lab.held_on}T00:00:00Z`),
          )}{" "}
          · {labLength(lab.minutes)} each, in Techniques, Training &amp; Practice
          {lab.guests > 0 ? ` · ${lab.guests} community guests` : ""}
        </p>
        {lab.note && <p className="mt-1">{lab.note}</p>}
      </div>

      <section className="flex flex-col gap-3" aria-labelledby="attendance">
        <h2 id="attendance" className={sectionTitle}>
          Who was there (in person)
        </h2>
        <Roster labId={lab.id} people={people} present={presentIds} />
      </section>

      <details className={`${card} flex flex-col gap-3`}>
        <summary className="cursor-pointer font-medium text-brand">Change the details</summary>
        <div className="mt-4 flex flex-col gap-4">
          <LabForm
            id={lab.id}
            initial={{
              title: lab.title,
              heldOn: lab.held_on,
              minutes: lab.minutes,
              trainings: programs,
              cohortId: lab.cohort_id,
              guests: lab.guests,
              note: lab.note,
            }}
            trainings={options.trainings}
            cohorts={options.cohorts}
          />
          <DeleteLab id={lab.id} />
        </div>
      </details>
    </div>
  );
}
