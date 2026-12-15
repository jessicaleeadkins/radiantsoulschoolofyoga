// Live-class times. Teachers enter and students read times in the school's time zone.
import { SCHOOL_TIME_ZONE } from "@/lib/school";

const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** The school's offset from UTC, in minutes, at a given instant. */
function offsetMinutes(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SCHOOL_TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(at);
  const n = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"));
  return (asUtc - Math.floor(at.getTime() / 60000) * 60000) / 60000;
}

/** "2026-12-20T18:00" as entered at the school → an ISO instant, or null. */
export function schoolLocalToUtc(local: string): string | null {
  const m = LOCAL.exec(local);
  if (!m) return null;
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  if (Number.isNaN(guess)) return null;
  // Two passes settle the offset across a daylight-saving change.
  let utc = guess - offsetMinutes(new Date(guess)) * 60000;
  utc = guess - offsetMinutes(new Date(utc)) * 60000;
  return new Date(utc).toISOString();
}

export function classTimeLabel(iso: string): string {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("en-US", { timeZone: SCHOOL_TIME_ZONE, weekday: "short", month: "short", day: "numeric" }).format(d);
  const time = new Intl.DateTimeFormat("en-US", { timeZone: SCHOOL_TIME_ZONE, hour: "numeric", minute: "2-digit" }).format(d);
  return `${day} · ${time} ET`;
}

/** A class is past once it has ended. */
export function isPast(startsAt: string, durationMinutes: number, now: Date): boolean {
  return new Date(startsAt).getTime() + durationMinutes * 60000 <= now.getTime();
}

/** An ISO instant → "YYYY-MM-DDTHH:mm" at the school, for a date-and-time field. */
export function utcToSchoolLocal(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SCHOOL_TIME_ZONE,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(iso));
  const g = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}`;
}
