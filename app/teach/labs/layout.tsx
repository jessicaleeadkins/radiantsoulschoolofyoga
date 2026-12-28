import { requireSection } from "@/lib/auth";

// Asana Lab attendance gives hours, so it sits with Review (Teach → People → Roles).
export default async function SectionLayout({ children }: { children: React.ReactNode }) {
  await requireSection("teach_review");
  return children;
}
