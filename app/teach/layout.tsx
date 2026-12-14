import { requireStaff } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { page } from "@/components/ui";

export default async function TeachLayout({ children }: { children: React.ReactNode }) {
  await requireStaff();
  return (
    <>
      <AppHeader showTeach />
      <main className={page}>{children}</main>
    </>
  );
}
