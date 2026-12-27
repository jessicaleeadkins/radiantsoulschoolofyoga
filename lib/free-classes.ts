// The monthly limit on free community classes for free accounts. The month is the class's month, at the school.
import { SCHOOL_TIME_ZONE } from "@/lib/school";

export type FreeClasses = {
  /** Free classes a month; null means no limit. */
  cap: number | null;
  /** "YYYY-MM" → how many free classes taken that month. */
  used: Record<string, number>;
  /** Free classes this person has taken a place in. */
  claimed: string[];
  /** Upcoming free classes that have a live stream. */
  streams: string[];
};

export const NO_FREE_CLASSES: FreeClasses = { cap: null, used: {}, claimed: [], streams: [] };

/** Reads what my_free_classes returns, keeping only well-formed values. */
export function readFreeClasses(raw: unknown): FreeClasses {
  if (!raw || typeof raw !== "object") return NO_FREE_CLASSES;
  const r = raw as Record<string, unknown>;
  const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const used: Record<string, number> = {};
  if (r.used && typeof r.used === "object") {
    for (const [k, v] of Object.entries(r.used as Record<string, unknown>)) if (/^\d{4}-\d{2}$/.test(k) && typeof v === "number") used[k] = v;
  }
  return { cap: typeof r.cap === "number" ? r.cap : null, used, claimed: ids(r.claimed), streams: ids(r.streams) };
}

/** "2027-01" for a class on any day in January 2027 at the school. */
export function monthKey(iso: string | Date): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: SCHOOL_TIME_ZONE, year: "numeric", month: "2-digit" }).formatToParts(new Date(iso));
  const n = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${n("year")}-${n("month")}`;
}

/** "January" for a class in January at the school. */
export function monthName(iso: string | Date): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: SCHOOL_TIME_ZONE, month: "long" }).format(new Date(iso));
}

export type FreeState = "claimed" | "open" | "limit";

/** Where one free class stands for a free account. */
export function freeState(classId: string, startsAt: string, f: FreeClasses): FreeState {
  if (f.claimed.includes(classId)) return "claimed";
  if (f.cap === null) return "open";
  return (f.used[monthKey(startsAt)] ?? 0) < f.cap ? "open" : "limit";
}

/** "You've taken 2 of your 5 free classes for December." */
export function usageLine(f: FreeClasses, now: Date = new Date()): string | null {
  if (f.cap === null) return null;
  const used = Math.min(f.used[monthKey(now)] ?? 0, f.cap);
  const month = monthName(now);
  if (f.cap === 0) return "Free community classes are for members right now.";
  return used >= f.cap
    ? `You've taken all ${f.cap} of your free classes for ${month}.`
    : `You've taken ${used} of your ${f.cap} free classes for ${month}.`;
}

/** The message when a free class is over the limit. */
export function limitMessage(cap: number | null, startsAt: string): string {
  return cap === 0
    ? "Free community classes are for members right now."
    : `You've used your ${cap} free classes for ${monthName(startsAt)}.`;
}
