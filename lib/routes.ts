// Route rules shared by middleware (edge) and server code. No Node- or server-only imports here.

const PROTECTED_PREFIXES = ["/app", "/teach"];

/** True for /app and /teach and anything below them. */
export function isProtectedPath(path: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Shared by the login form (before sending) and the server action. */
export function parseEmail(input: unknown): { ok: true; email: string } | { ok: false; error: string } {
  const email = typeof input === "string" ? input.trim().toLowerCase() : "";
  if (!EMAIL_RE.test(email) || email.length > 254) return { ok: false, error: "Please enter a valid email." };
  return { ok: true, email };
}
