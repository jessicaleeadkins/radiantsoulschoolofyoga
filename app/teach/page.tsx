import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { card, mainButton, secondaryButton } from "@/components/ui";

export default async function TeachToday() {
  const me = await requireStaff();
  const supabase = await createServerClient();
  const [hours, work] = await Promise.all([
    supabase.from("practice_logs").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("submissions").select("id", { count: "exact", head: true }).eq("status", "submitted"),
  ]);
  const toReview = work.count ?? 0;
  const toConfirm = hours.count ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-medium text-brand">Today</h1>
      <section className={`${card} flex flex-col gap-4`}>
        <Link href="/teach/review" className={mainButton}>
          Work to review ({toReview})
        </Link>
        <Link href="/teach/hours" className={secondaryButton}>
          Hours to confirm ({toConfirm})
        </Link>
      </section>
      <section className="flex flex-wrap gap-3">
        <Link href="/teach/content" className={secondaryButton}>
          Add content
        </Link>
        {me.role === "admin" && (
          <Link href="/teach/users" className={secondaryButton}>
            Users
          </Link>
        )}
      </section>
    </div>
  );
}
