import { getSections, requireProfile, isStaffRole } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { createServerClient } from "@/lib/supabase/server";
import { page } from "@/components/ui";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  // Numbers on the tabs for what's new since each was last opened.
  const supabase = await createServerClient();
  const [{ data: badges }, sections] = await Promise.all([supabase.rpc("my_badges"), getSections()]);
  return (
    <>
      <AppHeader
        showTeach={isStaffRole(profile.role)}
        role={profile.role}
        sections={sections}
        badges={(badges ?? {}) as Record<string, number>}
      />
      <main className={page}>{children}</main>
    </>
  );
}
