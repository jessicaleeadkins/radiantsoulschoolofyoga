import HomeTiles from "@/components/HomeTiles";
import { isStaff, requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadHours } from "@/lib/progress";
import { todayInSchoolTz } from "@/lib/practice";

export default async function StudentHome() {
  const profile = await requireProfile();
  const supabase = await createServerClient();

  let totalMinutes = 0;
  let requiredMinutes = 200 * 60;
  if (profile.level === "trainee" && profile.program) {
    const hours = await loadHours(supabase, profile.id, profile.program);
    totalMinutes = hours.totalMinutes;
    requiredMinutes = hours.requiredMinutes;
  }

  const { data: next } = await supabase
    .from("session_blocks")
    .select("title, held_on")
    .gte("held_on", todayInSchoolTz(new Date()))
    .order("held_on")
    .limit(1)
    .maybeSingle();
  const nextUp = next
    ? `${next.title}, ${new Date(`${next.held_on}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" })}`
    : null;

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <HomeTiles
        level={profile.level}
        firstName={profile.full_name?.split(" ")[0] ?? null}
        nextUp={nextUp}
        totalMinutes={totalMinutes}
        requiredMinutes={requiredMinutes}
        isStaff={isStaff(profile)}
      />
    </main>
  );
}
