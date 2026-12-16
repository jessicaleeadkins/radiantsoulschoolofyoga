import { requireSection } from "@/lib/auth";

// Only roles given the Cue Coach (Teach → People → Roles) can open these pages.
export default async function SectionLayout({ children }: { children: React.ReactNode }) {
  await requireSection("coach");
  return children;
}
