import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { classTimeLabel, isPast } from "@/lib/live";
import { AddLiveClassForm, LiveClassList, type AdminClass } from "@/app/teach/classes/LiveClassesAdmin";

export default async function TeachLiveClassesPage() {
  await requireStaff();
  const supabase = await createServerClient();
  const [{ data: classes }, { data: links }] = await Promise.all([
    supabase.from("live_classes").select("id, title, starts_at, duration_minutes, access, recording_class_id").order("starts_at"),
    supabase.from("live_class_links").select("class_id, join_url"),
  ]);
  const linkFor = new Map((links ?? []).map((l) => [l.class_id, l.join_url]));
  const now = new Date();
  const rows: AdminClass[] = (classes ?? []).map((c) => ({
    id: c.id,
    title: c.title,
    when: classTimeLabel(c.starts_at),
    access: c.access,
    joinUrl: linkFor.get(c.id) ?? null,
    past: isPast(c.starts_at, c.duration_minutes, now),
    hasRecording: Boolean(c.recording_class_id),
  }));

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-medium text-brand">Live classes</h1>
        <p className="text-ink/70">Everyone sees the schedule. Only the people you choose get the class link.</p>
      </div>
      <AddLiveClassForm />
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Coming up</h2>
        <LiveClassList classes={rows.filter((r) => !r.past)} />
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Past classes</h2>
        <p className="text-ink/70">Paste a recording and it goes into the Class Library with the same title and access.</p>
        <LiveClassList classes={rows.filter((r) => r.past).reverse()} />
      </section>
    </div>
  );
}
