import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { card, mainButton, secondaryButton } from "@/components/ui";
import { GuideCard } from "@/components/GuideCard";

export default async function TeachToday() {
  await requireStaff();
  const supabase = await createServerClient();
  const [hours, work, interest] = await Promise.all([
    supabase.from("practice_logs").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("submissions").select("id", { count: "exact", head: true }).eq("status", "submitted"),
    supabase.from("ytt_interest").select("user_id", { count: "exact", head: true }).is("contacted_at", null),
  ]);
  const toReview = work.count ?? 0;
  const toConfirm = hours.count ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-medium text-brand">Today</h1>
      <GuideCard />
      <section className={`${card} flex flex-col gap-4`}>
        <Link href="/teach/review" className={mainButton}>
          Work to review ({toReview})
        </Link>
        <Link href="/teach/hours" className={secondaryButton}>
          Hours to confirm ({toConfirm})
        </Link>
        <Link href="/teach/interest" className={secondaryButton}>
          Interested in training ({interest.count ?? 0})
        </Link>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Post something</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Link href="/teach/announcements" className={secondaryButton}>
            Announcement
          </Link>
          <Link href="/teach/classes" className={secondaryButton}>
            Live class
          </Link>
          <Link href="/teach/library" className={secondaryButton}>
            Library video
          </Link>
          <Link href="/teach/content" className={secondaryButton}>
            Training content
          </Link>
        </div>
      </section>
    </div>
  );
}
