// Cue Coach by Radiant Soul: the Cue Coach sold on its own, on the web, by Jessica Adkins, LLC.

export const CUE_COACH_NAME = "Cue Coach by Radiant Soul";
export const PUBLISHER = "Jessica Adkins, LLC";
/** Practices a day on a plan that includes the Coach. */
export const COACH_DAILY = 10;

export type Plan = "member" | "teacher" | "coach";
const LIVE = ["active", "trialing", "past_due"];

/** The plan someone pays for now, or null. */
export function livePlan(m: { plan?: string | null; status?: string | null } | null | undefined): Plan | null {
  if (!m || !LIVE.includes(m.status ?? "")) return null;
  return m.plan === "teacher" || m.plan === "coach" ? m.plan : "member";
}

/** Plans that open the Coach: Cue Coach and the Teacher membership. */
export function includesCoach(plan: Plan | null): boolean {
  return plan === "teacher" || plan === "coach";
}

/** Plans that give the membership's perks: the membership and the Teacher membership. */
export function includesMembership(plan: Plan | null): boolean {
  return plan === "member" || plan === "teacher";
}

/** "$14.99 a month or $119 a year" from cents. */
export function coachPriceLine(monthly: number | null | undefined, yearly: number | null | undefined): string | null {
  const d = (c: number) => `$${(c / 100).toFixed(c % 100 ? 2 : 0)}`;
  if (!monthly) return null;
  return yearly ? `${d(monthly)} a month or ${d(yearly)} a year` : `${d(monthly)} a month`;
}
