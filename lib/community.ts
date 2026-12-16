// Labels shared by the teacher and student community screens.
export const AUDIENCE_LABEL: Record<string, string> = {
  everyone: "Everyone with an account",
  members: "Members, trainees and alumni",
  trainees: "Current trainees only",
};

export const ACCESS_LABEL: Record<string, string> = {
  free: "Free community class: everyone joins free",
  members: "Members, trainees and alumni",
};

const SCHOOL_GROUP = { name: "Radiant Soul students and alumni", url: "https://www.facebook.com/groups/radiantsoulschoolofyoga" };
const COMMUNITY_GROUP = { name: "Radiant Soul community", url: "https://www.facebook.com/share/g/192eFFFPNS/" };

/** Trainees, alumni and teachers belong to the school; everyone else to the wider community. */
export function isSchoolMember(level: string, role: string): boolean {
  return level === "trainee" || level === "alumni" || role === "teacher" || role === "admin";
}

/** The Facebook group a person is invited to. */
export function groupFor(level: string, role: string) {
  return isSchoolMember(level, role) ? SCHOOL_GROUP : COMMUNITY_GROUP;
}

export function timeAgo(iso: string, now: Date): string {
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" }).format(new Date(iso));
}
