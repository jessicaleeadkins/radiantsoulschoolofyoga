import Link from "next/link";
import { isStaffRole, requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { timeAgo } from "@/lib/community";
import { sentLine } from "@/lib/messages";
import { Icon } from "@/components/Icon";
import { card, cardFlush, mainButton, muted, pageTitle } from "@/components/ui";

/** Private conversations between the school's staff and its members and students. */
export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ all?: string; sent?: string }> }) {
  const profile = await requireProfile();
  const { all, sent } = await searchParams;
  const staff = isStaffRole(profile.role);
  const admin = profile.role === "admin";
  const everyone = admin && all === "1";
  // Students (in a training or graduated) can write to the school; members reply to messages from it.
  const canStart = staff || profile.role === "student";

  const supabase = await createServerClient();
  const { data: threads } = await supabase.rpc("my_threads", { p_all: everyone });
  const list = threads ?? [];
  const now = new Date();

  return (
    <div className="flex flex-col gap-5">
      <h1 className={pageTitle}>Messages</h1>

      {sent && (
        <p role="status" className="rounded-xl bg-sand-light p-4 text-teal">
          {sentLine(Math.max(1, Number.parseInt(sent, 10) || 1))}
        </p>
      )}

      {canStart && (
        <Link href="/app/messages/new" className={mainButton}>
          <Icon name="plus" className="h-5 w-5" />
          {staff ? "New message" : "Write to a teacher"}
        </Link>
      )}

      {admin && (
        <nav aria-label="Which conversations" className="flex gap-1 rounded-full bg-sand-light p-1 text-sm">
          {[
            { on: !everyone, href: "/app/messages", label: "Mine" },
            { on: everyone, href: "/app/messages?all=1", label: "Everyone's" },
          ].map((t) => (
            <Link
              key={t.label}
              href={t.href}
              aria-current={t.on ? "page" : undefined}
              className={`flex-1 rounded-full px-4 py-2 text-center ${t.on ? "bg-white font-medium text-brand" : "text-ink/70"}`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      )}

      {list.length === 0 ? (
        <p className={`${card} text-center text-ink/70`}>
          {everyone
            ? "No one has sent a message yet."
            : staff
              ? "No messages yet. Write to a student, a group or a whole training."
              : canStart
                ? "No messages yet. Questions for your teachers can go here, privately."
                : "No messages yet. Messages from the school will show here."}
        </p>
      ) : (
        <ul className={`${cardFlush} flex flex-col divide-y divide-sand-light`}>
          {list.map((t) => (
            <li key={t.id}>
              <Link href={`/app/messages/${t.id}`} className="flex items-start gap-3 px-5 py-4 hover:bg-cream">
                <span
                  aria-hidden
                  className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${t.unread ? "bg-accent" : "bg-transparent"}`}
                />
                <span className="min-w-0 flex-1">
                  <span className={`block text-brand ${t.unread ? "font-semibold" : "font-medium"}`}>
                    {t.unread && <span className="sr-only">New: </span>}
                    {t.subject}
                  </span>
                  <span className={`block ${muted}`}>
                    {everyone && !t.mine ? `${t.staff_name} and ${t.student_name}` : t.other_name} · {timeAgo(t.last_message_at, now)}
                  </span>
                  {t.preview && <span className="mt-1 block truncate text-sm text-ink/80">{t.preview}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
