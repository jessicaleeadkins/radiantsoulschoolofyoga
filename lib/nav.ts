// The student app's main places. Trainees and alumni get their training; everyone else gets classes.
import type { IconName } from "@/components/Icon";

/** `also`: other paths this tab holds, so it stays lit on them. */
export type Tab = { label: string; href: string; icon: IconName; also?: string[] };

const HOME: Tab = { label: "Home", href: "/app", icon: "home" };
const TRAINING: Tab = { label: "Training", href: "/app/training", icon: "book" };
const HOURS: Tab = { label: "Hours", href: "/app/hours", icon: "clock" };
const COACH: Tab = { label: "Coach", href: "/app/coach", icon: "mic" };
const CLASSES: Tab = { label: "Classes", href: "/app/classes", icon: "video" };
const LIBRARY: Tab = { label: "Library", href: "/app/library", icon: "play" };
const COMMUNITY: Tab = { label: "Community", href: "/app/community", icon: "users" };

const APP_TABS: [string, Tab][] = [
  ["training", TRAINING],
  ["coach", COACH],
  ["hours", HOURS],
  ["classes", CLASSES],
  ["library", LIBRARY],
  ["community", COMMUNITY],
];

/** Home, then each section this person's role sees (set in Teach → People → Roles). */
export function tabsFor(sections: string[]): Tab[] {
  return [HOME, ...APP_TABS.filter(([key]) => sections.includes(key)).map(([, tab]) => tab)];
}

// Which section each page belongs to. Home, Settings, Enrol and Teach's Today are for everyone.
const SECTION_PATHS: [string, string][] = [
  ["/app/training", "training"],
  ["/app/assignments", "training"],
  ["/app/coach", "coach"],
  ["/app/hours", "hours"],
  ["/app/log", "hours"],
  ["/app/classes", "classes"],
  ["/app/library", "library"],
  ["/app/community", "community"],
  ["/teach/review", "teach_review"],
  ["/teach/hours", "teach_review"],
  ["/teach/coach", "teach_review"],
  ["/teach/content", "teach_curriculum"],
  ["/teach/modules", "teach_curriculum"],
  ["/teach/cohorts", "teach_curriculum"],
  ["/teach/students", "teach_curriculum"],
  ["/teach/classes", "teach_classes"],
  ["/teach/library", "teach_classes"],
];

export function sectionForPath(pathname: string): string | null {
  return SECTION_PATHS.find(([path]) => isActive(pathname, path))?.[1] ?? null;
}

export function isActive(pathname: string, href: string): boolean {
  if (href === "/app") return pathname === "/app";
  return pathname === href || pathname.startsWith(`${href}/`);
}

// Teach mode's main places, shaped like the student tabs.
const TODAY: Tab = { label: "Today", href: "/teach", icon: "home", also: ["/teach/announcements"] };
const REVIEW: Tab = { label: "Review", href: "/teach/review", icon: "check", also: ["/teach/hours", "/teach/coach"] };
const CURRICULUM: Tab = { label: "Curriculum", href: "/teach/content", icon: "book", also: ["/teach/modules", "/teach/cohorts", "/teach/students"] };
const TEACH_CLASSES: Tab = { label: "Classes", href: "/teach/classes", icon: "video", also: ["/teach/library"] };
const PEOPLE: Tab = { label: "People", href: "/teach/users", icon: "users", also: ["/teach/payments", "/teach/roles"] };

/** Today, the teaching sections this person sees, and People for admins. */
export function teachTabs(role: string, sections: string[]): Tab[] {
  const tabs = [
    TODAY,
    ...([
      ["teach_review", REVIEW],
      ["teach_curriculum", CURRICULUM],
      ["teach_classes", TEACH_CLASSES],
    ] as [string, Tab][])
      .filter(([key]) => role === "admin" || sections.includes(key))
      .map(([, tab]) => tab),
  ];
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
