import { requireProfile, isStaffRole } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { createServerClient } from "@/lib/supabase/server";
import { page } from "@/components/ui";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  // Numbers on the tabs for what's new since each was last opened.
  const supabase = await createServerClient();
  const { data: badges } = await supabase.rpc("my_badges");
  return (
    <>
      <AppHeader
        showTeach={isStaffRole(profile.role)}
        level={profile.level}
        role={profile.role}
        badges={(badges ?? {}) as Record<string, number>}
      />
      <main className={page}>{children}</main>
    </>
  );
}
