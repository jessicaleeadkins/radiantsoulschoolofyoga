import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { mainButton } from "@/components/ui";

export default async function TeachToday() {
  await requireStaff();
  const supabase = await createServerClient();
  const { count } = await supabase
    .from("practice_logs")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold text-plum">Today</h1>
      <Link href="/teach/hours" className={mainButton}>
        Hours to confirm ({count ?? 0})
      </Link>
    </div>
  );
}
