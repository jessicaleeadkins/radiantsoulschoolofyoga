// View as: a teacher or admin steps into a student's account to see and demo exactly what they see.

/** What the bar needs: which View as session this is, whose account, and where to go back to. */
export type ViewAs = { id: string; targetId: string; name: string; readOnly: boolean; back: string };

/** Readable by the server only (httpOnly). */
export const VIEW_AS_COOKIE = "rs_va";
/** The teacher's own sign-in, kept to switch back. httpOnly. */
export const VIEW_AS_BACK_COOKIE = "rs_va_back";
/** Response header on a save refused while viewing a real person. */
export const VIEW_AS_BLOCKED_HEADER = "x-view-as";

/** Paths that still accept a save while viewing: leaving View as, and signing out. */
export const VIEW_AS_ALLOWED_POSTS = ["/view-as/exit", "/auth/signout"];

/** The View as cookie, but only when the signed-in person is the one being viewed (else it's left over). */
export function readViewAs(raw: string | undefined, signedInId?: string | null): ViewAs | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<ViewAs>;
    if (typeof v.id !== "string" || typeof v.name !== "string" || typeof v.targetId !== "string") return null;
    if (signedInId !== undefined && signedInId !== v.targetId) return null;
    return { id: v.id, targetId: v.targetId, name: v.name, readOnly: v.readOnly !== false, back: safeBack(v.back) };
  } catch {
    return null;
  }
}

/** Only a path on this site, so a crafted link can't send anyone elsewhere. */
export function safeBack(path: unknown, fallback = "/teach/users"): string {
  return typeof path === "string" && path.startsWith("/") && !path.startsWith("//") ? path : fallback;
}

type Person = { id: string; role: "member" | "student" | "teacher" | "admin"; disabled_at?: string | null };

/** Teachers can view as members and students; admins also as teachers. Nobody views as an admin, themselves, or a closed account. */
export function canViewAs(me: Person, target: Person): boolean {
  if (me.id === target.id || target.disabled_at) return false;
  if (me.role !== "teacher" && me.role !== "admin") return false;
  if (target.role === "admin") return false;
  if (target.role === "teacher") return me.role === "admin";
  return true;
}

/** The Supabase session id inside an access token (its JWT payload), so the database can recognise it. */
export function sessionIdOf(accessToken: string): string | null {
  try {
    const payload = accessToken.split(".")[1];
    const b64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const json = JSON.parse(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)));
    return typeof json.session_id === "string" ? json.session_id : null;
  } catch {
    return null;
  }
}
