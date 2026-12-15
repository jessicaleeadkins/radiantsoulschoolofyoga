import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { groupFor, isSchoolMember, timeAgo } from "@/lib/community";
import { AnnouncementCard } from "@/components/AnnouncementCard";
import { Icon } from "@/components/Icon";
import { card, cardFlush, mainButton, muted, pageTitle } from "@/components/ui";

export default async function CommunityPage({ searchParams }: { searchParams: Promise<{ space?: string }> }) {
  const profile = await requireProfile();
  const school = isSchoolMember(profile.level, profile.role);
  const { space: asked } = await searchParams;
  const space = school && asked !== "everyone" ? "school" : "everyone";
  const group = groupFor(profile.level, profile.role);

  const supabase = await createServerClient();
  // Opening the tab clears its number.
  await supabase.rpc("mark_seen", { p_area: "community" });
  // Row-level security returns only what this person may see: their space, and private questions only to the asker and teachers.
  const [{ data: posts }, { data: announcement }] = await Promise.all([
    supabase
      .from("forum_posts")
      .select("id, title, author_name, author_is_staff, private, pinned, reply_count, last_activity_at")
      .eq("space", space)
      .order("pinned", { ascending: false })
      .order("last_activity_at", { ascending: false })
      .limit(50),
    supabase
      .from("announcements")
      .select("id, title, body, link_url, created_at")
      .eq("published", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const now = new Date();
  const list = posts ?? [];

  return (
    <div className="flex flex-col gap-5">
      <h1 className={pageTitle}>Community</h1>

      <a href={group.url} className={`${card} flex items-center gap-4 hover:ring-2 hover:ring-accent`}>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sand-light text-brand">
          <Icon name="users" className="h-6 w-6" />
        </span>
        <span className="flex-1">
          <span className="block font-medium text-brand">Join our Facebook group</span>
          <span className={muted}>{group.name}</span>
        </span>
        <Icon name="external" className="h-5 w-5 text-brand" />
      </a>

      {announcement && (
        <div className="flex flex-col gap-2">
          <AnnouncementCard a={announcement} />
          <Link href="/app/community/announcements" className="self-end text-sm text-brand underline-offset-4 hover:underline">
            All announcements
          </Link>
        </div>
      )}

      <section aria-labelledby="forum-heading" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="forum-heading" className="text-lg font-medium">
            Questions and conversations
          </h2>
        </div>

        {school && (
          <nav aria-label="Forum spaces" className="flex gap-1 rounded-full bg-sand-light p-1 text-sm">
            {(["school", "everyone"] as const).map((s) => (
              <Link
                key={s}
                href={`/app/community?space=${s}`}
                aria-current={space === s ? "page" : undefined}
                className={`flex-1 rounded-full px-4 py-2 text-center ${space === s ? "bg-white font-medium text-brand" : "text-ink/70"}`}
              >
                {s === "school" ? "School" : "Everyone"}
              </Link>
            ))}
          </nav>
        )}

        <Link href={`/app/community/new?space=${space}`} className={mainButton}>
          <Icon name="plus" className="h-5 w-5" />
          Ask a question
        </Link>

        {list.length === 0 ? (
          <p className={`${card} text-center text-ink/70`}>Be the first to start a conversation here.</p>
        ) : (
          <ul className={`${cardFlush} flex flex-col divide-y divide-sand-light`}>
            {list.map((p) => (
              <li key={p.id}>
                <Link href={`/app/community/${p.id}`} className="flex items-start gap-3 px-5 py-4 hover:bg-cream">
                  <span className="flex-1">
                    <span className="flex items-center gap-1.5 font-medium text-brand">
                      {p.pinned && <Icon name="pin" className="h-4 w-4 text-accent" label="Pinned" />}
                      {p.private && <Icon name="lock" className="h-4 w-4 text-ink/60" label="Private" />}
                      {p.title}
                    </span>
                    <span className={muted}>
                      {p.author_name}
                      {p.author_is_staff && " (teacher)"} · {timeAgo(p.last_activity_at, now)}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1 text-sm text-ink/60">
                    <Icon name="chat" className="h-4 w-4" />
                    {p.reply_count}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
