import { SubNav, CLASS_PAGES } from "@/components/SubNav";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { classTimeLabel, isPast, utcToSchoolLocal } from "@/lib/live";
import { describeRecurrence } from "@/lib/recurrence";
import { AddLiveClassForm, LiveClassList, type AdminClass } from "@/app/teach/classes/LiveClassesAdmin";
import { muted, pageTitle } from "@/components/ui";

const SHOW_UPCOMING = 30;

export default async function TeachLiveClassesPage() {
  await requireStaff();
  const supabase = await createServerClient();
  const [{ data: classes }, { data: links }, { data: series }] = await Promise.all([
    supabase
      .from("live_classes")
      .select("id, title, description, starts_at, duration_minutes, access, recording_class_id, series_id, kind, price_cents, in_person, location")
      .order("starts_at"),
    supabase.from("live_class_links").select("class_id, join_url"),
    supabase.from("live_class_series").select("id, freq, every, weekdays, monthly_by, until"),
  ]);
  const linkFor = new Map((links ?? []).map((l) => [l.class_id, l.join_url]));
  // A series is described from its first class, which fixes the weekday and date it repeats on.
  const firstStart = new Map<string, string>();
  for (const c of classes ?? []) if (c.series_id && !firstStart.has(c.series_id)) firstStart.set(c.series_id, c.starts_at);
  const seriesLabel = new Map(
    (series ?? []).map((s) => [
      s.id,
      describeRecurrence(utcToSchoolLocal(firstStart.get(s.id) ?? new Date().toISOString()), {
        freq: s.freq as "daily" | "weekly" | "monthly",
        interval: s.every,
        weekdays: s.weekdays,
        monthlyBy: s.monthly_by as "date" | "weekday",
        until: s.until,
      }),
    ]),
  );

  const now = new Date();
  const rows: AdminClass[] = (classes ?? []).map((c) => ({
    id: c.id,
    title: c.title,
    description: c.description,
    when: classTimeLabel(c.starts_at),
    startsLocal: utcToSchoolLocal(c.starts_at),
    durationMinutes: c.duration_minutes,
    access: c.access,
    joinUrl: linkFor.get(c.id) ?? null,
    past: isPast(c.starts_at, c.duration_minutes, now),
    hasRecording: Boolean(c.recording_class_id),
    seriesLabel: c.series_id ? (seriesLabel.get(c.series_id) ?? "Repeats") : null,
    kind: c.kind,
    priceDollars: c.price_cents === null ? "" : String(c.price_cents / 100),
    inPerson: c.in_person,
    location: c.location,
  }));
  const upcoming = rows.filter((r) => !r.past);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <SubNav label="Classes" items={CLASS_PAGES} current="/teach/classes" />
        <h1 className={pageTitle}>Live classes</h1>
        <p className={muted}>Everyone sees the schedule. Only the people you choose get the class link.</p>
      </div>
      <AddLiveClassForm />
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Coming up</h2>
        <LiveClassList classes={upcoming.slice(0, SHOW_UPCOMING)} />
        {upcoming.length > SHOW_UPCOMING && (
          <p className={muted}>
            Showing the next {SHOW_UPCOMING} of {upcoming.length}. To change a whole series, edit its next class and choose &ldquo;This and all later
            classes&rdquo;.
          </p>
        )}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Past classes</h2>
        <p className={muted}>Paste a recording and it goes into the Video library with the same title and access.</p>
        <LiveClassList classes={rows.filter((r) => r.past).reverse().slice(0, SHOW_UPCOMING)} />
      </section>
    </div>
  );
}
