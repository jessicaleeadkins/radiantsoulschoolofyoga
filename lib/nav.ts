// The student app's main places. Trainees and alumni get their training; everyone else gets classes.
import type { IconName } from "@/components/Icon";

/** `also`: other paths this tab holds, so it stays lit on them. */
export type Tab = { label: string; href: string; icon: IconName; also?: string[] };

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

// Teach mode's main places, shaped like the student tabs.
const TODAY: Tab = { label: "Today", href: "/teach", icon: "home", also: ["/teach/announcements"] };
const REVIEW: Tab = { label: "Review", href: "/teach/review", icon: "check", also: ["/teach/hours"] };
const CURRICULUM: Tab = { label: "Curriculum", href: "/teach/content", icon: "book", also: ["/teach/modules", "/teach/cohorts", "/teach/students"] };
const TEACH_CLASSES: Tab = { label: "Classes", href: "/teach/classes", icon: "video", also: ["/teach/library"] };
const PEOPLE: Tab = { label: "People", href: "/teach/users", icon: "users", also: ["/teach/payments"] };

export function teachTabs(role: string): Tab[] {
  const tabs = [TODAY, REVIEW, CURRICULUM, TEACH_CLASSES];
  return role === "admin" ? [...tabs, PEOPLE] : tabs;
}

/** Whether a tab is lit on this page: its own path (Today and Home only exactly), or one of the paths it also holds. */
export function tabActive(pathname: string, tab: Tab): boolean {
  const own = tab.href === "/teach" ? pathname === "/teach" : isActive(pathname, tab.href);
  return own || (tab.also ?? []).some((p) => isActive(pathname, p));
}

const BADGE_AREA: Record<string, "training" | "library" | "community"> = {
  "/app/training": "training",
  "/app/library": "library",
  "/app/community": "community",
};

/** The number to show on a tab ("9+" past nine), or null: none for zero, or while you're on that tab. */
export function badgeFor(href: string, badges: Partial<Record<string, number>>, pathname: string): string | null {
  const area = BADGE_AREA[href];
  const n = area ? (badges[area] ?? 0) : 0;
  if (n <= 0 || isActive(pathname, href)) return null;
  return n > 9 ? "9+" : String(n);
}
