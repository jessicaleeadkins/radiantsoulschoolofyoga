import type { Metadata } from "next";
import { requireSection } from "@/lib/auth";

// Added to the home screen from here, it opens as Cue Coach.
export const metadata: Metadata = { manifest: "/cue-coach.webmanifest", appleWebApp: { title: "Cue Coach", capable: true } };

// Only roles given the Cue Coach (Teach → People → Roles) can open these pages.
export default async function SectionLayout({ children }: { children: React.ReactNode }) {
  await requireSection("coach");
  return children;
}
