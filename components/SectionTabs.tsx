import { getSections } from "@/lib/auth";
import { SubNav } from "@/components/SubNav";

const GROUPS = {
  training: [
    { href: "/app/training", label: "Modules", section: "training" },
    { href: "/app/hours", label: "Hours", section: "hours" },
    { href: "/app/reading", label: "Reading library", section: "training" },
  ],
  classes: [
    { href: "/app/classes", label: "Live classes", section: "classes" },
    { href: "/app/library", label: "Video library", section: "library" },
  ],
} as const;

/** The pill switch between two pages that share a tab: Modules, Hours and the Reading library, or Live classes and Video library. Hidden when only one is open. */
export async function SectionTabs({ group, current }: { group: keyof typeof GROUPS; current: string }) {
  const sections = await getSections();
  const items = GROUPS[group].filter((i) => sections.includes(i.section));
  if (items.length < 2) return null;
  return <SubNav label={group === "training" ? "Training" : "Classes"} items={items.map(({ href, label }) => ({ href, label }))} current={current} />;
}
