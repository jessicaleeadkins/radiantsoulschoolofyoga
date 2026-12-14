import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadHours } from "@/lib/hours-data";
import { formatHours } from "@/lib/hours";
import { PROGRAMS } from "@/lib/programs";
import { HoursRings } from "@/components/HoursRings";
import { mainButton } from "@/components/ui";

export default async function HoursPage() {
  const profile = await requireProfile();
  if (!profile.program) {
    return (
      <div className="flex flex-col gap-6">
        <h1 className="text-3xl font-semibold text-brand">My Hours</h1>
        <p>Your hours show here once a teacher adds you to a training program.</p>
        <Link href="/app" className={mainButton}>
          Back to home
        </Link>
      </div>
    );
  }

  const supabase = await createServerClient();
  const [hours, pending] = await Promise.all([
    loadHours(supabase, profile.id, profile.program),
    supabase
      .from("practice_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", profile.id)
      .eq("status", "pending"),
  ]);
  const program = PROGRAMS[profile.program];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold text-brand">My Hours</h1>
      <p className="text-xl">
        {formatHours(hours.totalMinutes)} of {program.requiredMinutes / 60} hours · {program.name}
      </p>
      {(pending.count ?? 0) > 0 && <p>{pending.count} logged practice waiting for a teacher to confirm.</p>}
      <HoursRings categories={hours.categories} />
      <Link href="/app/log" className={mainButton}>
        Log practice
      </Link>
    </div>
  );
}
