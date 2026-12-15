import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { loadHours } from "@/lib/hours-data";
import { PROGRAMS } from "@/lib/programs";
import { todayInSchoolTz } from "@/lib/practice";
import { HomeTiles } from "@/components/HomeTiles";

function formatDay(isoDate: string) {
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}

export default async function StudentHome() {
  const profile = await requireProfile();
  const supabase = await createServerClient();

  let totalMinutes = 0;
  let requiredMinutes = 0;
  let nextUp: string | null = null;

  // Row-level security returns only announcements meant for this person; show the newest.
  const { data: announcement } = await supabase
    .from("announcements")
    .select("id, title, body, link_url, created_at")
    .eq("published", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (profile.level === "trainee" && profile.program) {
    const [hours, next] = await Promise.all([
      loadHours(supabase, profile.id, profile.program),
      supabase
        .from("session_blocks")
        .select("title, held_on")
        .gte("held_on", todayInSchoolTz(new Date()))
        .order("held_on")
        .limit(1)
        .maybeSingle(),
    ]);
    totalMinutes = hours.totalMinutes;
    requiredMinutes = PROGRAMS[profile.program].requiredMinutes;
    if (next.data) nextUp = `${next.data.title} · ${formatDay(next.data.held_on)}`;
  }

  return (
    <HomeTiles
      level={profile.level}
      firstName={profile.full_name?.split(" ")[0] ?? null}
      nextUp={nextUp}
      totalMinutes={totalMinutes}
      requiredMinutes={requiredMinutes}
      announcement={announcement}
    />
  );
}
