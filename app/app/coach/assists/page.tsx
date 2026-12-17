import Link from "next/link";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { PoseFigure } from "@/components/PoseFigure";
import { cardFlush, muted, pageTitle } from "@/components/ui";

export const metadata = { title: "Hands-on assists" };

/** 300-hour: practice hands-on assists, scenario by scenario. */
export default async function AssistsPage() {
  const me = await requireProfile();
  const supabase = await createServerClient();
  const { data: allowed } = await supabase.rpc("can_practice_assists");
  if (!allowed) redirect("/app/coach");
  const [{ data: list }, { data: done }] = await Promise.all([
    supabase.rpc("assist_practice_list"),
    supabase.from("coach_sessions").select("assist_scenario_id, score").eq("user_id", me.id).eq("mode", "assist").eq("status", "done"),
  ]);
  const best = new Map<string, number>();
  for (const d of done ?? []) if (d.assist_scenario_id) best.set(d.assist_scenario_id, Math.max(best.get(d.assist_scenario_id) ?? 0, d.score ?? 0));
  const scenarios = list ?? [];
  const poses = [...new Set(scenarios.map((s) => s.pose))];
  const staff = me.role === "teacher" || me.role === "admin";

  return (
    <div className="flex flex-col gap-5">
      <Link href="/app/coach" className="self-start text-sm text-brand underline underline-offset-4">
        ← Coach
      </Link>
      <div>
        <h1 className={pageTitle}>Hands-on assists</h1>
        <p className={muted}>
          Read about the student, decide whether touch fits, ask for consent, then show where your hands go and what you&rsquo;d say. Some
          students are best served with no touch at all.
        </p>
        {staff && (
          <Link href="/teach/coach/assists" className="mt-2 inline-block text-sm font-medium text-brand underline underline-offset-4">
            Write and approve scenarios
          </Link>
        )}
      </div>
      {scenarios.length === 0 ? (
        <p className={muted}>Your teachers are preparing scenarios. Check back soon.</p>
      ) : (
        poses.map((pose) => (
          <section key={pose} className="flex flex-col gap-2" aria-label={pose}>
            <h2 className="flex items-center gap-3 font-medium text-brand">
              <PoseFigure name={pose} size={48} />
              {pose}
            </h2>
            <ul className={`${cardFlush} divide-y divide-sand-light`}>
              {scenarios
                .filter((s) => s.pose === pose)
                .map((s) => (
                  <li key={s.id}>
                    <Link href={`/app/coach/assists/${s.id}`} className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-sand-light">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{s.title}</span>
                        <span className="block truncate text-sm text-ink/60">{s.situation}</span>
                      </span>
                      {best.has(s.id) && <span className="shrink-0 text-sm text-teal">Best {best.get(s.id)}</span>}
                    </Link>
                  </li>
                ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
