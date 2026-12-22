import { z } from "zod";

const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

const schema = z.object({
  fullName: z.preprocess(blankToNull, z.string().trim().max(120, "Please keep the name under 120 characters.").nullable().default(null)),
  role: z.enum(["student", "teacher", "admin"], { errorMap: () => ({ message: "Pick a role." }) }),
  level: z.enum(["free", "member", "trainee", "alumni"], { errorMap: () => ({ message: "Pick an account level." }) }),
  program: z.preprocess(blankToNull, z.string().regex(/^[A-Z0-9][A-Z0-9-]{1,23}$/, "Pick a program.").nullable().default(null)),
  cohortId: z.preprocess(blankToNull, z.string().uuid("Pick a cohort.").nullable().default(null)),
});

export type UserUpdate = z.infer<typeof schema>;

export function parseUserUpdate(input: unknown): { ok: true; value: UserUpdate } | { ok: false; error: string } {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  if ((v.level === "trainee" || v.level === "alumni") && !v.program) {
    return { ok: false, error: "Pick a program for a trainee or graduate." };
  }
  if (v.cohortId && !v.program) return { ok: false, error: "Pick a program first." };
  return { ok: true, value: v };
}
