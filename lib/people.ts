// Sorting people into the filters on Teach → People.

export type PersonSummary = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: string;
  level: string;
  program: string | null;
  disabled_at?: string | null;
  phone?: string | null;
  email_verified_at?: string | null;
};

export const PEOPLE_FILTERS = [
  { key: "all", label: "Everyone" },
  { key: "trainee", label: "Trainees" },
  { key: "alumni", label: "Graduates" },
  { key: "member", label: "Members" },
  { key: "free", label: "Free" },
  { key: "staff", label: "Teachers & admins" },
  { key: "off", label: "Turned off" },
] as const;
export type PeopleFilter = (typeof PEOPLE_FILTERS)[number]["key"];

export function inFilter(p: PersonSummary, filter: PeopleFilter): boolean {
  if (filter === "all") return true;
  if (filter === "off") return Boolean(p.disabled_at);
  if (filter === "staff") return p.role === "teacher" || p.role === "admin";
  return p.level === filter && p.role !== "teacher" && p.role !== "admin";
}

export function matches(p: PersonSummary, query: string): boolean {
  const q = query.trim().toLowerCase();
  const digits = q.replace(/\D/g, "");
  return (
    !q ||
    (p.full_name ?? "").toLowerCase().includes(q) ||
    (p.email ?? "").toLowerCase().includes(q) ||
    (digits.length >= 3 && (p.phone ?? "").includes(digits))
  );
}

/** The short tags on a person's row. */
export function tagsFor(p: PersonSummary, cohortName?: string | null, programNames?: Record<string, string>): string[] {
  const tags: string[] = [];
  if (p.role === "admin") tags.push("Admin");
  else if (p.role === "teacher") tags.push("Teacher");
  else if (p.role === "student") tags.push(p.level === "trainee" ? "Student · in training" : p.level === "member" ? "Student · graduate · member" : "Student · graduate");
  else tags.push(p.level === "member" ? "Member" : "Member · free");
  if (p.program && p.role === "student") tags.push(programNames?.[p.program] ?? p.program);
  if (cohortName) tags.push(cohortName);
  return tags;
}

export const PURCHASE_LABEL: Record<string, string> = {
  membership: "Membership",
  class: "Class",
  workshop: "Workshop",
  library: "Video library class, to keep",
  library_rental: "Video library class, 48 hours",
  ytt_full: "Tuition, in full",
  ytt_deposit: "Tuition deposit",
  ytt_plan: "Tuition, monthly payment",
  ytt_balance: "Tuition balance",
};
