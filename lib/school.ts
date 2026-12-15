// The school runs on Eastern time.
export const SCHOOL_TIME_ZONE = "America/New_York";

/** A YYYY-MM-DD date moved by whole days (calendar math, no time zone). */
export function shiftDate(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
