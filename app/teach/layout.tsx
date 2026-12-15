import { getSections, requireStaff } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { page } from "@/components/ui";

export default async function TeachLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaff();
  const sections = await getSections();
  return (
    <>
      <AppHeader showTeach role={me.role} sections={sections} />
      <main className={page}>{children}</main>
    </>
  );
}
