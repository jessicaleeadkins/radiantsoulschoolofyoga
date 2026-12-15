import { requireStaff } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { page } from "@/components/ui";

export default async function TeachLayout({ children }: { children: React.ReactNode }) {
  const me = await requireStaff();
  return (
    <>
      <AppHeader showTeach level={me.level} role={me.role} />
      <main className={page}>{children}</main>
    </>
  );
}
