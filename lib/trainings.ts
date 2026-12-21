// Trainings: the two teacher trainings and any others an admin adds (CE credit courses and more).
// Each has a code everything else points at; the code never changes and people never see it.

export type TrainingKind = "ytt" | "ce" | "course";
export type Pacing = "self_paced" | "cohort";

export type Training = {
  code: string;
  name: string;
  shortName: string;
  kind: TrainingKind;
  pacing: Pacing;
  hours: number | null;
  ceHours: number | null;
  priceCents: number | null;
  memberPercent: number | null;
  description: string;
  openForSignup: boolean;
  archived: boolean;
  sort: number;
};

export const KIND_LABEL: Record<TrainingKind, string> = {
  ytt: "Teacher training",
  ce: "CE credit course",
  course: "Course",
};

export const PACING_LABEL: Record<Pacing, string> = {
  self_paced: "Self-paced",
  cohort: "With a group, on set dates",
};

/** The two teacher trainings keep their tuition (deposits, payment plans, early bird) on the Payments page. */
export function hasTuitionSettings(code: string): boolean {
  return code === "200HR" || code === "300HR";
}

/** The hours someone needs to finish, in minutes (0 when the training doesn't set any). */
export function requiredMinutes(t: Pick<Training, "hours"> | null | undefined): number {
  return t?.hours ? Math.round(t.hours * 60) : 0;
}

/** Trainings that aren't archived, in their order. */
export function activeTrainings(list: Training[]): Training[] {
  return list.filter((t) => !t.archived);
}

/** The training asked for in a link, or the first active one. */
export function pickTraining(list: Training[], asked: string | undefined | null): Training | null {
  const active = activeTrainings(list);
  return active.find((t) => t.code === asked) ?? list.find((t) => t.code === asked) ?? active[0] ?? null;
}

/** "Radiance 200-hour" (or "200-hour" when short); the code itself if the training isn't in the list. */
export function trainingLabel(list: Training[], code: string | null | undefined, short = false): string {
  if (!code) return "";
  const t = list.find((x) => x.code === code);
  if (!t) return code;
  return short ? t.shortName : t.name;
}

/** Labels by code, for components that only need names. */
export function labelMap(list: Training[], short = false): Record<string, string> {
  return Object.fromEntries(list.map((t) => [t.code, short ? t.shortName : t.name]));
}

/** A new code from a training's short name: "Trauma-informed yoga" → "TRAUMA-INFORMED-YOGA", made unique. */
export function makeTrainingCode(shortName: string, taken: string[]): string {
  const base =
    shortName
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 20)
      .replace(/-+$/g, "") || "COURSE";
  const padded = base.length < 2 ? `${base}-1` : base;
  const used = new Set(taken.map((c) => c.toUpperCase()));
  if (!used.has(padded)) return padded;
  for (let n = 2; n < 1000; n++) {
    const candidate = `${padded.slice(0, 20)}-${n}`;
    if (!used.has(candidate)) return candidate;
  }
  return `${padded.slice(0, 16)}-${Date.now() % 10000}`;
}

/** "15 CE hours", "1.5 CE hours", "1 CE hour". */
export function ceHoursLabel(h: number | null): string {
  if (!h) return "";
  const n = Math.round(h * 10) / 10;
  return `${n} CE ${n === 1 ? "hour" : "hours"}`;
}

/** The form field for an item's hours category in one training ("categoryId200", "categoryId300", "categoryId_CE-1"). */
export function categoryField(code: string): string {
  if (code === "200HR") return "categoryId200";
  if (code === "300HR") return "categoryId300";
  return `categoryId_${code}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The hours category a form picked for one training, or null. */
export function pickedCategory(input: unknown, code: string | undefined): string | null {
  if (!code || !input || typeof input !== "object") return null;
  const v = (input as Record<string, unknown>)[categoryField(code)];
  return typeof v === "string" && UUID.test(v) ? v : null;
}
