// The student app's main places. Trainees and alumni get their training; everyone else gets classes.
import type { IconName } from "@/components/Icon";

export type Tab = { label: string; href: string; icon: IconName };

const HOME: Tab = { label: "Home", href: "/app", icon: "home" };
const TRAINING: Tab = { label: "Training", href: "/app/training", icon: "book" };
const HOURS: Tab = { label: "Hours", href: "/app/hours", icon: "clock" };
const CLASSES: Tab = { label: "Classes", href: "/app/classes", icon: "video" };
const LIBRARY: Tab = { label: "Library", href: "/app/library", icon: "play" };
const COMMUNITY: Tab = { label: "Community", href: "/app/community", icon: "users" };

export function tabsFor(level: string, role = "student"): Tab[] {
  if (level === "trainee" || level === "alumni") return [HOME, TRAINING, HOURS, CLASSES, COMMUNITY];
  // Teachers browse both trainings' coursework, and preview the hours log, from their own tabs.
  if (role === "teacher" || role === "admin") return [HOME, TRAINING, HOURS, CLASSES, COMMUNITY];
  return [HOME, CLASSES, LIBRARY, COMMUNITY];
}

export function isActive(pathname: string, href: string): boolean {
  if (href === "/app") return pathname === "/app";
  return pathname === href || pathname.startsWith(`${href}/`);
}
