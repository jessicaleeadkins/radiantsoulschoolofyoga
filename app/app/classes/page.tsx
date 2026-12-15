import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { classTimeLabel, isPast } from "@/lib/live";
import { RADIANCE_URL } from "@/lib/site";
import { card, mainButton } from "@/components/ui";

export default async function LiveClassesPage() {
  await requireProfile();
  const supabase = await createServerClient();
  const since = new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString();
  const [{ data: classes }, { data: links }] = await Promise.all([
    supabase
      .from("live_classes")
      .select("id, title, description, starts_at, duration_minutes, access")
      .eq("published", true)
      .gte("starts_at", since)
      .order("starts_at")
      .limit(30),
    // Row-level security returns only the links this person may use.
    supabase.from("live_class_links").select("class_id, join_url"),
  ]);
  const linkFor = new Map((links ?? []).map((l) => [l.class_id, l.join_url]));
  const now = new Date();
  const upcoming = (classes ?? []).filter((c) => !isPast(c.starts_at, c.duration_minutes, now));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-semibold text-brand">Live Classes</h1>
        <p className="text-ink/70">All times are Eastern.</p>
      </div>
      {upcoming.length === 0 ? (
        <p>No live classes on the schedule right now. Check back soon.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {upcoming.map((c) => {
            const url = linkFor.get(c.id);
            return (
              <li key={c.id} className={`${card} flex flex-col gap-3`}>
                <div>
                  <p className="text-sm font-medium text-accent">
                    {classTimeLabel(c.starts_at)} · {c.duration_minutes} min
                  </p>
                  <h2 className="text-xl font-semibold text-brand">{c.title}</h2>
                  {c.description && <p className="mt-1 whitespace-pre-line">{c.description}</p>}
                </div>
                {url ? (
                  <a href={url} className={`${mainButton} self-start`}>
                    Join class
                  </a>
                ) : (
                  <p className="text-ink/80">
                    This class is for members and trainees.{" "}
                    <a href={RADIANCE_URL} className="font-medium text-brand underline underline-offset-4">
                      Explore our teacher training
                    </a>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
