import { requireProfile, isStaffRole } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { page } from "@/components/ui";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  return (
    <>
      <AppHeader showTeach={isStaffRole(profile.role)} level={profile.level} role={profile.role} />
      <main className={page}>{children}</main>
    </>
  );
}
