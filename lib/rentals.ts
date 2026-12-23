// Watching a video for 48 hours on a free account (a rental), as people see it.

/** How long a rental lasts. */
export const RENTAL_HOURS = 48;

/** "Thu 8:00 PM", in the school's time (Eastern), for when a rental runs out. */
export function untilLabel(iso: string): string {
  return new Date(iso).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
}

/** How many videos can be free with an account at once (the database holds the same limit). */
export const FREE_VIDEO_LIMIT = 5;
