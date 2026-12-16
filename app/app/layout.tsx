import { getSections, requireProfile, isStaffRole } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { createServerClient } from "@/lib/supabase/server";
import { page } from "@/components/ui";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  // Unread notifications for the bell.
  const supabase = await createServerClient();
  const [{ data: unread }, sections] = await Promise.all([supabase.rpc("sync_my_notifications"), getSections()]);
  return (
    <>
      <AppHeader
        showTeach={isStaffRole(profile.role)}
        role={profile.role}
        sections={sections}
        unread={(unread as number | null) ?? 0}
      />
      <main className={page}>{children}</main>
    </>
  );
}
