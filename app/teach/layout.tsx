import { createServerClient } from "@/lib/supabase/server";
import { getSections, requireStaff } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { page } from "@/components/ui";

export default async function TeachLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaff();
  const sections = await getSections();
  const { data: unread } = await (await createServerClient()).rpc("sync_my_notifications");
  return (
    <>
      <AppHeader showTeach role={me.role} sections={sections} unread={(unread as number | null) ?? 0} />
      <main className={page}>{children}</main>
    </>
  );
}
