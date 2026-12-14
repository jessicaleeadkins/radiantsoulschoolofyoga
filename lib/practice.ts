// Self-logged practice: input rules and the idempotent save. Hours count only after a teacher approves.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

export const SCHOOL_TIME_ZONE = "America/New_York";

export const LOG_KINDS = [
  { value: "class", label: "Class" },
  { value: "meditation", label: "Meditation" },
  { value: "self_practice", label: "Self-practice" },
  { value: "teaching", label: "Teaching" },
] as const;
export type LogKind = (typeof LOG_KINDS)[number]["value"];

export type PracticeLogInput = {
  kind: LogKind;
  minutes: number;
  loggedOn: string; // YYYY-MM-DD, school time zone
  note?: string;
  requestId: string;
};

type Parsed = { ok: true; value: PracticeLogInput } | { ok: false; error: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Today's calendar date in the school's time zone, as YYYY-MM-DD (the server runs in UTC). */
export function todayInSchoolTz(now: Date): string {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SCHOOL_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

function isRealDate(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

export function parsePracticeLog(input: unknown, now: Date): Parsed {
  const raw = (input ?? {}) as Record<string, unknown>;

  const kind = raw.kind;
  if (!LOG_KINDS.some((k) => k.value === kind)) return { ok: false, error: "Pick what kind of practice this was." };

  const minutes = typeof raw.minutes === "string" && raw.minutes.trim() !== "" ? Number(raw.minutes) : raw.minutes;
  if (typeof minutes !== "number" || !Number.isInteger(minutes) || minutes < 1 || minutes > 600) {
    return { ok: false, error: "Minutes must be between 1 and 600." };
  }

  const loggedOn = typeof raw.loggedOn === "string" ? raw.loggedOn.trim() : "";
  if (!isRealDate(loggedOn)) return { ok: false, error: "Please enter a valid date." };
  // YYYY-MM-DD strings compare correctly as text.
  if (loggedOn > todayInSchoolTz(now)) return { ok: false, error: "That date hasn't happened yet." };

  const requestId = typeof raw.requestId === "string" ? raw.requestId : "";
  if (!UUID_RE.test(requestId)) return { ok: false, error: "Something went wrong. Please reload and try again." };

  const noteText = typeof raw.note === "string" ? raw.note.trim() : "";
  if (noteText.length > 1000) return { ok: false, error: "Please keep the note under 1,000 characters." };

  return {
    ok: true,
    value: { kind: kind as LogKind, minutes, loggedOn, note: noteText === "" ? undefined : noteText, requestId },
  };
}

export type SaveResult = { ok: true } | { ok: false; error: string };

/**
 * Saves a pending log for the student's own program. The same requestId saved twice
 * (a double-tapped button, a retried request) leaves exactly one row.
 */
export async function savePracticeLog(
  client: SupabaseClient<Database>,
  profile: { id: string; program: Database["public"]["Enums"]["program_code"] | null },
  input: unknown,
  now: Date,
): Promise<SaveResult> {
  if (!profile.program) return { ok: false, error: "You're not enrolled in a training program yet." };

  const parsed = parsePracticeLog(input, now);
  if (!parsed.ok) return parsed;
  const log = parsed.value;

  const { data: existing } = await client
    .from("practice_logs")
    .select("id")
    .eq("request_id", log.requestId)
    .maybeSingle();
  if (existing) return { ok: true };

  const { error } = await client.from("practice_logs").insert({
    user_id: profile.id,
    program: profile.program,
    kind: log.kind,
    minutes: log.minutes,
    logged_on: log.loggedOn,
    note: log.note ?? null,
    contact: false,
    status: "pending",
    request_id: log.requestId,
  });
  // 23505 = the same requestId landed a moment earlier (race between two taps): already saved.
  if (error && error.code !== "23505") return { ok: false, error: "We couldn't save that. Please try again." };
  return { ok: true };
}
