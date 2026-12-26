import { z } from "zod";

const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

// A person's details on the People page. Members and students are one choice here ("person"): which they are
// follows from their trainings, so the role can't disagree with them.
const schema = z.object({
  fullName: z.preprocess(blankToNull, z.string().trim().max(120, "Please keep the name under 120 characters.").nullable().default(null)),
  role: z.enum(["person", "teacher", "admin"], { errorMap: () => ({ message: "Pick a role." }) }),
  membershipComp: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()).default(false),
});

export type UserUpdate = z.infer<typeof schema>;

export function parseUserUpdate(input: unknown): { ok: true; value: UserUpdate } | { ok: false; error: string } {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  return { ok: true, value: parsed.data };
}

const code = z.string().regex(/^[A-Z0-9][A-Z0-9-]{1,23}$/, "Pick a training.");

/** One of a person's trainings, as an admin sets it. */
export const enrolmentSchema = z.object({
  training: code,
  status: z.enum(["active", "graduated"], { errorMap: () => ({ message: "Pick in training or graduated." }) }),
  cohortId: z.preprocess(blankToNull, z.string().uuid("Pick a group.").nullable().default(null)),
});

/** What to call someone: Member, Student, Teacher or Admin. */
export function roleLabel(role: string): string {
  return { member: "Member", student: "Student", teacher: "Teacher", admin: "Admin" }[role] ?? "Member";
}
