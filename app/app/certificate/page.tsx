import Link from "next/link";
import { isStaffRole, requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadHours } from "@/lib/hours-data";
import { PROGRAMS, type ProgramCode } from "@/lib/programs";
import { Wordmark } from "@/components/Wordmark";
import { PrintButton } from "./PrintButton";
import { muted, pageTitle } from "@/components/ui";

export const metadata = { title: "Certificate of completion" };

/** A graduate's certificate of completion, to print or save as a PDF. Teachers see a preview with their own name. */
export default async function CertificatePage() {
  const me = await requireProfile();
  const staff = isStaffRole(me.role);
  const graduate = me.level === "alumni" && me.program;

  if (!graduate && !staff) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className={pageTitle}>Your certificate</h1>
        <p>Your certificate of completion appears here once you graduate from your teacher training.</p>
        <Link href="/app/settings" className="self-start font-medium text-brand underline underline-offset-4">
          Back to Settings
        </Link>
      </div>
    );
  }

  const program: ProgramCode = graduate && me.program ? me.program : "200HR";
  const supabase = await createServerClient();
  const [hours, { data: cohort }] = await Promise.all([
    graduate ? loadHours(supabase, me.id, program) : Promise.resolve(null),
    me.cohort_id ? supabase.from("cohorts").select("name, ends_on").eq("id", me.cohort_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const completed = cohort?.ends_on
    ? new Date(`${cohort.ends_on}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })
    : null;
  const minutes = hours ? hours.totalMinutes : PROGRAMS[program].requiredMinutes;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1 print:hidden">
        <Link href="/app/settings#certificate" className="self-start text-sm text-brand underline underline-offset-4">
          ← Settings
        </Link>
        <h1 className={pageTitle}>Your certificate</h1>
        {!graduate && <p className={muted}>Preview: graduates see their own name, training, hours and completion date here.</p>}
      </div>

      <article
        aria-label="Certificate of completion"
        className="flex flex-col items-center gap-5 rounded-2xl border-4 border-double border-brand bg-white px-6 py-10 text-center print:rounded-none print:border-8"
      >
        <Wordmark size="lg" />
        <p className="text-xs font-medium uppercase tracking-[0.3em] text-accent">Certificate of completion</p>
        <p className="text-ink/70">This certifies that</p>
        <p className="font-serif text-4xl text-brand">{me.full_name || "Your name"}</p>
        <p className="max-w-md text-ink/80">
          has completed the <span className="font-medium text-ink">{PROGRAMS[program].name} Yoga Teacher Training</span> at Radiant Soul
          School of Yoga, with {Math.round(minutes / 60)} hours of training and practice.
        </p>
        {(completed || cohort?.name) && (
          <p className="text-ink/70">
            {cohort?.name ? `${cohort.name}` : ""}
            {cohort?.name && completed ? " · " : ""}
            {completed ? `Completed ${completed}` : ""}
          </p>
        )}
        <div className="mt-6 grid w-full max-w-md grid-cols-2 gap-8 text-sm text-ink/70">
          <div className="border-t border-ink/40 pt-2">Lead trainer</div>
          <div className="border-t border-ink/40 pt-2">Date</div>
        </div>
      </article>

      <PrintButton />
    </div>
  );
}
