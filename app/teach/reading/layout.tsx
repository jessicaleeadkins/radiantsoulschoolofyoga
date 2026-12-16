import { requireSection } from "@/lib/auth";

// Only roles given this section (Teach → People → Roles) can open these pages.
export default async function SectionLayout({ children }: { children: React.ReactNode }) {
  await requireSection("teach_curriculum");
  return children;
}
