// The student app's main places. Trainees and alumni get their training; everyone else gets classes.
import type { IconName } from "@/components/Icon";

/** `also`: other paths this tab holds, so it stays lit on them. */
/** `short`: a shorter name for the phone's bottom bar, where space is tight. */
export type Tab = { label: string; href: string; icon: IconName; also?: string[]; short?: string };

const HOME: Tab = { label: "Home", href: "/app", icon: "home" };

/** A place someone can put in their menu: the section that opens it, and a line for Settings. */
export type Choice = { key: string; section: string; tab: Tab; about: string };

export const APP_CHOICES: Choice[] = [
  { key: "training", section: "training", about: "Modules, readings and essays", tab: { label: "Training", href: "/app/training", icon: "book" } },
  { key: "hours", section: "hours", about: "Log and track your hours", tab: { label: "Hours", href: "/app/hours", icon: "clock" } },
  { key: "reading", section: "training", about: "The student manual and your books", tab: { label: "Reading library", short: "Reading", href: "/app/reading", icon: "reading" } },
  { key: "recordings", section: "training", about: "Recorded lectures to watch any time", tab: { label: "Recorded lectures", short: "Lectures", href: "/app/recordings", icon: "play" } },
  { key: "coach", section: "coach", about: "Practice cues, challenges and Sanskrit", tab: { label: "Coach", href: "/app/coach", icon: "mic" } },
  { key: "classes", section: "classes", about: "Live classes, with the library inside", tab: { label: "Classes", href: "/app/classes", icon: "video" } },
  { key: "library", section: "library", about: "On-demand video classes", tab: { label: "Video library", short: "Videos", href: "/app/library", icon: "play" } },
  { key: "community", section: "community", about: "Posts and replies", tab: { label: "Community", href: "/app/community", icon: "users" } },
];

/** Home is always first; up to four places follow it, so the phone menu never passes five. */
export const MAX_PICKS = 4;

/** The usual menu: Training holds Hours and Reading, and Classes holds the Video library. */
const APP_DEFAULT = ["training", "coach", "classes", "community"];
// When a role has the inside page but not the outer one, the inside page takes its spot.
const STANDS_IN: Record<string, string> = { training: "hours", classes: "library" };
// The pages a tab also holds while they have no tab of their own.
const HOLDS: Record<string, { key: string; paths: string[] }[]> = {
  training: [
    { key: "hours", paths: ["/app/hours", "/app/log"] },
    { key: "reading", paths: ["/app/reading"] },
    { key: "recordings", paths: ["/app/recordings"] },
  ],
  classes: [{ key: "library", paths: ["/app/library"] }],
};

function available(choices: Choice[], sections: string[]) {
  return choices.filter((c) => sections.includes(c.section));
}

/** This person's picks, in their order: saved ones they can still open, or the usual menu. */
function chosenKeys(choices: Choice[], sections: string[], saved: string[] | null | undefined, fallback: string[]): string[] {
  const open = new Set(available(choices, sections).map((c) => c.key));
  const wanted = saved ?? fallback.map((k) => (open.has(k) ? k : (STANDS_IN[k] ?? k)));
  return [...new Set(wanted)].filter((k) => open.has(k)).slice(0, MAX_PICKS);
}

/** The places this person's role opens, for the menu picker in Settings. */
export function appChoices(sections: string[]): Choice[] {
  return available(APP_CHOICES, sections);
}

export function appPicks(sections: string[], saved?: string[] | null): string[] {
  return chosenKeys(APP_CHOICES, sections, saved, APP_DEFAULT);
}

/** Home, then this person's picks (Settings → Your menu), or the usual menu. */
export function tabsFor(sections: string[], saved?: string[] | null): Tab[] {
  const picks = appPicks(sections, saved);
  return [
    HOME,
    ...picks.map((key) => {
      const tab = APP_CHOICES.find((c) => c.key === key)!.tab;
      const held = (HOLDS[key] ?? []).filter((h) => !picks.includes(h.key)).flatMap((h) => h.paths);
      const also = [...(key === "training" ? ["/app/assignments"] : []), ...held];
      return also.length ? { ...tab, also } : tab;
    }),
  ];
}

/** The places left out of the menu, one tap away under More. */
export function moreFor(sections: string[], saved?: string[] | null): Tab[] {
  const picks = appPicks(sections, saved);
  return appChoices(sections)
    .filter((c) => !picks.includes(c.key))
    .map((c) => c.tab);
}

// Which section each page belongs to. Home, Settings, Enrol and Teach's Today are for everyone.
const SECTION_PATHS: [string, string][] = [
  ["/app/training", "training"],
  ["/app/assignments", "training"],
  ["/app/reading", "training"],
  ["/app/recordings", "training"],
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
  ["/teach/reading", "teach_curriculum"],
  ["/teach/bank", "teach_curriculum"],
  ["/teach/recordings", "teach_curriculum"],
  ["/teach/trainings", "teach_curriculum"],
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

// Teach mode's main places, shaped like the student tabs. Today is always first.
const TODAY: Tab = { label: "Today", href: "/teach", icon: "home", also: ["/teach/announcements", "/teach/interest"] };

export const TEACH_CHOICES: Choice[] = [
  {
    key: "review",
    section: "teach_review",
    about: "Essays, hours and coach practices",
    tab: { label: "Review", href: "/teach/review", icon: "check", also: ["/teach/hours", "/teach/coach", "/teach/labs"] },
  },
  {
    key: "curriculum",
    section: "teach_curriculum",
    about: "Modules, cohorts and students",
    tab: { label: "Curriculum", href: "/teach/content", icon: "book", also: ["/teach/modules", "/teach/cohorts", "/teach/students", "/teach/reading", "/teach/bank", "/teach/recordings", "/teach/trainings"] },
  },
  {
    key: "classes",
    section: "teach_classes",
    about: "Live classes and the library",
    tab: { label: "Classes", href: "/teach/classes", icon: "video", also: ["/teach/library"] },
  },
  {
    key: "people",
    section: "admin",
    about: "Accounts, roles and payments",
    tab: { label: "People", href: "/teach/users", icon: "users", also: ["/teach/payments", "/teach/roles"] },
  },
];
const TEACH_DEFAULT = ["review", "curriculum", "classes", "people"];

// Admins see every teaching section, and People is theirs alone.
function teachSections(role: string, sections: string[]) {
  return role === "admin" ? TEACH_CHOICES.map((c) => c.section) : sections.filter((s) => s !== "admin");
}

export function teachChoices(role: string, sections: string[]): Choice[] {
  return available(TEACH_CHOICES, teachSections(role, sections));
}

export function teachPicks(role: string, sections: string[], saved?: string[] | null): string[] {
  return chosenKeys(TEACH_CHOICES, teachSections(role, sections), saved, TEACH_DEFAULT);
}

/** Today, then this person's teaching picks, or every teaching section they see. */
export function teachTabs(role: string, sections: string[], saved?: string[] | null): Tab[] {
  return [TODAY, ...teachPicks(role, sections, saved).map((key) => TEACH_CHOICES.find((c) => c.key === key)!.tab)];
}

export function teachMore(role: string, sections: string[], saved?: string[] | null): Tab[] {
  const picks = teachPicks(role, sections, saved);
  return teachChoices(role, sections)
    .filter((c) => !picks.includes(c.key))
    .map((c) => c.tab);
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
