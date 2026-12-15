import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { AnnouncementList, PostAnnouncementForm } from "@/app/teach/announcements/AnnouncementsAdmin";

export default async function TeachAnnouncementsPage() {
  await requireStaff();
  const supabase = await createServerClient();
  const { data } = await supabase
    .from("announcements")
    .select("id, title, body, link_url, audience, published, created_at")
    .order("created_at", { ascending: false });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-medium text-brand">Announcements</h1>
        <p className="text-ink/70">The newest one shows at the top of home for the people you choose, and all of them on Community.</p>
      </div>
      <PostAnnouncementForm />
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Posted</h2>
        <AnnouncementList rows={data ?? []} />
      </section>
    </div>
  );
}
