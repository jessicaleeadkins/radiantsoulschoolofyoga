import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";

export default async function TeacherToday() {
  const profile = await requireStaff();
  const supabase = await createServerClient();
  const { count } = await supabase
    .from("practice_logs")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-8">
      <h1 className="text-3xl font-semibold text-brand-dark">Today</h1>
      <p>Hi {profile.full_name?.split(" ")[0] ?? "there"}.</p>
      <Link href="/teach/hours" className="btn-primary">
        Hours to confirm ({count ?? 0})
      </Link>
      <Link href="/teach/people" className="text-brand underline">
        People and programs
      </Link>
    </main>
  );
}
