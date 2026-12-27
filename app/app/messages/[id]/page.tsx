import Link from "next/link";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { timeAgo } from "@/lib/community";
import { PRIVACY_NOTE, readThread } from "@/lib/messages";
import { ReplyBox } from "@/app/app/messages/[id]/ReplyBox";
import { card, muted, pageTitle } from "@/components/ui";

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await requireProfile();
  const supabase = await createServerClient();
  // Opening it marks it read (nothing changes in View as).
  await supabase.rpc("mark_thread_read", { p_thread: id });
  const { data } = await supabase.rpc("thread_messages", { p_thread: id });
  const thread = readThread(data);
  if (!thread) notFound();
  const other = profile.id === thread.student_id ? thread.staff_name : thread.student_name;
  const now = new Date();

  return (
    <div className="flex flex-col gap-5">
      <Link href="/app/messages" className="text-brand underline-offset-4 hover:underline">
        ← Messages
      </Link>
      <div>
        <h1 className={pageTitle}>{thread.subject}</h1>
        <p className={muted}>
          {thread.mine ? `With ${other}` : `Between ${thread.staff_name} and ${thread.student_name}`}
          {profile.role === "admin" && (
            <>
              {" · "}
              <Link href={`/teach/users/${thread.student_id}`} className="text-brand underline-offset-4 hover:underline">
                Their account
              </Link>
            </>
          )}
        </p>
      </div>

      <ol className="flex flex-col gap-3" aria-label="Messages">
        {thread.messages.map((m) => (
          <li key={m.id} className={`${card} flex flex-col gap-2 ${m.mine ? "sm:ml-10 bg-sand-light/40" : "sm:mr-10"}`}>
            <p className={muted}>
              <span className="font-medium text-ink">{m.mine ? "You" : m.sender_name}</span>
              {m.from_staff && !m.mine && <span className="ml-1 rounded-full bg-sand-light px-2 py-0.5 text-xs text-brand">Teacher</span>} ·{" "}
              {timeAgo(m.created_at, now)}
            </p>
            <p className="whitespace-pre-line">{m.body}</p>
          </li>
        ))}
      </ol>

      {thread.can_reply ? (
        <ReplyBox threadId={thread.id} note={PRIVACY_NOTE} />
      ) : (
        <p className={`${card} text-ink/70`}>
          {thread.mine ? "This account is turned off, so it can't get replies." : "You can read this conversation. Only the two people in it can reply."}
        </p>
      )}
    </div>
  );
}
