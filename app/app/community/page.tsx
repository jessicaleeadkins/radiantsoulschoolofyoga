import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { AnnouncementCard } from "@/components/AnnouncementCard";

export default async function CommunityPage() {
  await requireProfile();
  const supabase = await createServerClient();
  // Row-level security returns only the announcements meant for this person.
  const { data } = await supabase
    .from("announcements")
    .select("id, title, body, link_url, created_at")
    .eq("published", true)
    .order("created_at", { ascending: false })
    .limit(50);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold text-brand">Community</h1>
      {(data ?? []).length === 0 ? (
        <p>No announcements yet. News from the school will show up here.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {(data ?? []).map((a) => (
            <li key={a.id}>
              <AnnouncementCard a={a} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
