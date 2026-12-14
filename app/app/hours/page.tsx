import Link from "next/link";
import HoursRings from "@/components/HoursRings";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { formatHours } from "@/lib/hours";
import { loadHours } from "@/lib/progress";

export default async function MyHoursPage() {
  const profile = await requireProfile();
  if (!profile.program) {
    return (
      <main className="mx-auto max-w-xl px-4 py-8">
        <h1 className="text-3xl font-semibold text-brand-dark">My Hours</h1>
        <p className="mt-4">Your hours will show here once you&apos;re enrolled in a training.</p>
      </main>
    );
  }
  const supabase = await createServerClient();
  const hours = await loadHours(supabase, profile.id, profile.program);
  const { count: pending } = await supabase
    .from("practice_logs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", profile.id)
    .eq("status", "pending");

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-8">
      <div>
        <h1 className="text-3xl font-semibold text-brand-dark">My Hours</h1>
        <p className="mt-2">
          {formatHours(hours.totalMinutes)} of {Math.round(hours.requiredMinutes / 60)} hours
          {pending ? ` · ${pending} waiting for a teacher` : ""}
        </p>
      </div>
      <HoursRings categories={hours.categories} />
      <Link href="/app/log" className="btn-primary">
        Log practice
      </Link>
    </main>
  );
}
