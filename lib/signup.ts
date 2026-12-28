import { INVALID_EMAIL, isValidEmail } from "@/lib/email";
import { normalizePhone } from "@/lib/phone";

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

export type SignupField = "name" | "email" | "password" | "phone";
export type Signup = { name: string; email: string; password: string; phone: string | null };

/** A password's problem, or null when it's fine. */
export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN) return `Please use at least ${PASSWORD_MIN} characters for your password.`;
  if (password.length > PASSWORD_MAX) return `Please keep your password under ${PASSWORD_MAX} characters.`;
  return null;
}

/** Checks the registration form, in the order the fields appear. */
export function parseSignup(
  form: { get(name: string): unknown },
): { ok: true; value: Signup } | { ok: false; error: string; field: SignupField } {
  const name = String(form.get("name") ?? "").trim().slice(0, 120);
  if (!name) return { ok: false, error: "Please add your name.", field: "name" };
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!isValidEmail(email)) return { ok: false, error: INVALID_EMAIL, field: "email" };
  const password = String(form.get("password") ?? "");
  const problem = passwordProblem(password);
  if (problem) return { ok: false, error: problem, field: "password" };
  const phone = normalizePhone(form.get("phone"));
  if (!phone.ok) return { ok: false, error: phone.error, field: "phone" };
  return { ok: true, value: { name, email, password, phone: phone.value } };
}
