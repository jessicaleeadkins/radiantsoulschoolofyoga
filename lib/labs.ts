// Asana Labs: in-person sessions; students marked present get the lab's minutes in their hours.

export const LAB_CATEGORY = "Techniques, Training & Practice";
export const LAB_DEFAULT_MINUTES = 90;

/** The hours category a lab counts toward in a training: Techniques, Training & Practice, else the first one. */
export function labCategory(categories: { id: string; program: string; name: string; sort: number }[], program: string): string | null {
  const own = categories.filter((c) => c.program === program).sort((a, b) => a.sort - b.sort);
  return (own.find((c) => c.name === LAB_CATEGORY) ?? own[0])?.id ?? null;
}

/** "1.5 hours", "45 minutes", "1 hour" */
export function labLength(minutes: number): string {
  if (minutes < 60) return `${minutes} minutes`;
  const h = Math.round((minutes / 60) * 10) / 10;
  return `${h} hour${h === 1 ? "" : "s"}`;
}
