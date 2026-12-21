import { z } from "zod";

import { SCHOOL_TIME_ZONE } from "@/lib/school";
export { SCHOOL_TIME_ZONE };

export const LOG_KINDS = [
  { value: "class", label: "Class" },
  { value: "meditation", label: "Meditation" },
  { value: "self_practice", label: "Self-practice" },
  { value: "teaching", label: "Teaching" },
] as const;

export type LogKind = (typeof LOG_KINDS)[number]["value"];

/** Every kind of logged hours, including ones logged for you (a watched recording), by name. */
export const LOG_KIND_LABEL: Record<string, string> = {
  ...Object.fromEntries(LOG_KINDS.map((k) => [k.value, k.label])),
  recording: "Recorded lecture",
};

export type PracticeLogInput = {
  kind: LogKind;
  minutes: number;
  loggedOn: string; // YYYY-MM-DD
  note?: string;
  requestId: string;
};

const MINUTES_MESSAGE = "Minutes must be between 1 and 600.";
export const FUTURE_DATE_MESSAGE = "That date hasn't happened yet.";

/** Today's date (YYYY-MM-DD) at the school, whatever time zone the server runs in. */
export function todayInSchoolTz(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: SCHOOL_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function isRealDate(value: string): boolean {
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

const schema = z.object({
  kind: z.enum(["class", "meditation", "self_practice", "teaching"], {
    errorMap: () => ({ message: "Pick what kind of practice it was." }),
  }),
  minutes: z.coerce
    .number({ invalid_type_error: MINUTES_MESSAGE })
    .int(MINUTES_MESSAGE)
    .min(1, MINUTES_MESSAGE)
    .max(600, MINUTES_MESSAGE),
  loggedOn: z
    .string({ required_error: "Please pick a date." })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Please pick a date.")
    .refine(isRealDate, "Please pick a date."),
  note: z
    .string()
    .trim()
    .max(1000, "Please keep the note under 1,000 characters.")
    .optional()
    .transform((v) => (v ? v : undefined)),
  requestId: z.string().uuid("Something went wrong. Please reload the page and try again."),
});

export function parsePracticeLog(
  input: unknown,
  now: Date,
): { ok: true; value: PracticeLogInput } | { ok: false; error: string } {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  // YYYY-MM-DD strings compare correctly as text.
  if (parsed.data.loggedOn > todayInSchoolTz(now)) return { ok: false, error: FUTURE_DATE_MESSAGE };
  return { ok: true, value: parsed.data };
}
