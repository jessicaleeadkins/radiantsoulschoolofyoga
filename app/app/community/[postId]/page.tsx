import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile, isStaffRole } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { timeAgo } from "@/lib/community";
import { Icon } from "@/components/Icon";
import { DeleteReplyButton, PostControls, ReplyForm } from "@/app/app/community/[postId]/ThreadControls";
import { card, muted, pageTitle } from "@/components/ui";

function Byline({ name, staff, at, now }: { name: string | null; staff: boolean; at: string; now: Date }) {
  return (
    <p className={muted}>
      <span className="font-medium text-ink">{name}</span>
      {staff && <span className="ml-1 rounded-full bg-sand-light px-2 py-0.5 text-xs text-brand">Teacher</span>} · {timeAgo(at, now)}
    </p>
  );
}

export default async function PostPage({ params }: { params: Promise<{ postId: string }> }) {
  const { postId } = await params;
  const profile = await requireProfile();
  const supabase = await createServerClient();
  const [{ data: post }, { data: replies }] = await Promise.all([
    supabase
      .from("forum_posts")
      .select("id, author_id, author_name, author_is_staff, space, title, body, private, pinned, created_at")
      .eq("id", postId)
      .maybeSingle(),
    supabase.from("forum_replies").select("id, author_id, author_name, author_is_staff, body, created_at").eq("post_id", postId).order("created_at"),
  ]);
  if (!post) notFound();
  const staff = isStaffRole(profile.role);
  const now = new Date();

  return (
    <div className="flex flex-col gap-5">
      <Link href={`/app/community?space=${post.space}`} className="text-brand underline-offset-4 hover:underline">
        ← Community
      </Link>

      <article className={`${card} flex flex-col gap-3`}>
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wider text-accent">
          {post.space === "school" ? "School" : "Everyone"}
          {post.pinned && (
            <span className="flex items-center gap-1">
              · <Icon name="pin" className="h-3.5 w-3.5" /> Pinned
            </span>
          )}
          {post.private && (
            <span className="flex items-center gap-1 text-ink/60">
              · <Icon name="lock" className="h-3.5 w-3.5" /> Private: only you and teachers
            </span>
          )}
        </div>
        <h1 className={pageTitle}>{post.title}</h1>
        <Byline name={post.author_name} staff={post.author_is_staff} at={post.created_at} now={now} />
        <p className="whitespace-pre-line">{post.body}</p>
        <PostControls postId={post.id} canDelete={post.author_id === profile.id || staff} isStaff={staff} pinned={post.pinned} />
      </article>

      <section aria-labelledby="replies-heading" className="flex flex-col gap-3">
        <h2 id="replies-heading" className="text-lg font-medium">
          {(replies ?? []).length === 0 ? "No replies yet" : `${(replies ?? []).length} ${(replies ?? []).length === 1 ? "reply" : "replies"}`}
        </h2>
        <ul className="flex flex-col gap-3">
          {(replies ?? []).map((r) => (
            <li key={r.id} className={`${card} flex flex-col gap-2 ${r.author_is_staff ? "ring-accent/40" : ""}`}>
              <div className="flex items-center justify-between gap-3">
                <Byline name={r.author_name} staff={r.author_is_staff} at={r.created_at} now={now} />
                {(r.author_id === profile.id || staff) && <DeleteReplyButton replyId={r.id} postId={post.id} />}
              </div>
              <p className="whitespace-pre-line">{r.body}</p>
            </li>
          ))}
        </ul>
        <ReplyForm postId={post.id} />
      </section>
    </div>
  );
}
