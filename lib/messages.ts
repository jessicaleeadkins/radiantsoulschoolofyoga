// Private messages: who a staff message can go to, and reading a conversation from the database.

/** Who a staff member's message goes to. Each person gets their own private conversation. */
export type Audience =
  | { kind: "person"; id: string }
  | { kind: "cohort"; id: string }
  | { kind: "training"; code: string }
  | { kind: "graduates"; code: string }
  | { kind: "students" }
  | { kind: "members" };

/** "person:<id>", "cohort:<id>", "training:200HR", "graduates:200HR", "students", "members" → an audience. */
export function parseAudience(value: unknown): Audience | null {
  if (typeof value !== "string") return null;
  const [kind, rest] = value.split(":", 2);
  const id = /^[0-9a-f-]{36}$/i;
  if (kind === "person" && rest && id.test(rest)) return { kind, id: rest };
  if (kind === "cohort" && rest && id.test(rest)) return { kind, id: rest };
  if ((kind === "training" || kind === "graduates") && rest && /^[A-Za-z0-9_-]{1,40}$/.test(rest)) return { kind, code: rest };
  if (kind === "students" || kind === "members") return { kind };
  return null;
}

export type ThreadMessage = { id: string; body: string; created_at: string; sender_name: string; from_staff: boolean; mine: boolean };
export type Thread = {
  id: string;
  subject: string;
  staff_name: string;
  student_name: string;
  student_id: string;
  mine: boolean;
  can_reply: boolean;
  messages: ThreadMessage[];
};

/** Reads what thread_messages returns; null when it isn't a conversation this person can open. */
export function readThread(raw: unknown): Thread | null {
  if (!raw || typeof raw !== "object") return null;
  const t = raw as Record<string, unknown>;
  if (typeof t.id !== "string" || typeof t.subject !== "string") return null;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const messages = Array.isArray(t.messages)
    ? t.messages
        .filter((m): m is Record<string, unknown> => Boolean(m) && typeof m === "object")
        .map((m) => ({
          id: str(m.id),
          body: str(m.body),
          created_at: str(m.created_at),
          sender_name: str(m.sender_name) || "Someone",
          from_staff: m.from_staff === true,
          mine: m.mine === true,
        }))
    : [];
  return {
    id: t.id,
    subject: t.subject,
    staff_name: str(t.staff_name),
    student_name: str(t.student_name),
    student_id: str(t.student_id),
    mine: t.mine === true,
    can_reply: t.can_reply === true,
    messages,
  };
}

/** The line shown where messages are written. */
export const PRIVACY_NOTE = "Only you, them and the school's admins can read this conversation.";

/** "Sent to 12 people. Each gets their own private conversation." */
export function sentLine(count: number): string {
  return count === 1 ? "Sent." : `Sent to ${count} people. Each gets their own private conversation, so replies come only to you.`;
}
