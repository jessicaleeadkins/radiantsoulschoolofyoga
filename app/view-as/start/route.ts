import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { createServerClient } from "@/lib/supabase/server";
import { canViewAs, safeBack, sessionIdOf, VIEW_AS_BACK_COOKIE, VIEW_AS_COOKIE } from "@/lib/view-as";

const TWELVE_HOURS = 60 * 60 * 12;

/**
 * Start viewing as someone: keep the teacher's own sign-in aside, open a session for the person, and record
 * it so the database treats it as read-only (unless it's a demo account). The teacher lands on their Home.
 */
export async function POST(request: NextRequest) {
  const form = await request.formData();
  const targetId = String(form.get("targetId") ?? "");
  const back = safeBack(form.get("returnTo"), `/teach/users/${targetId}`);
  const go = (path: string) => NextResponse.redirect(new URL(path, request.url), { status: 303 });
  const backWith = (reason: string) => go(`${back}${back.includes("?") ? "&" : "?"}viewas=${reason}`);

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return go("/login");

  const [{ data: me }, { data: target }] = await Promise.all([
    supabase.from("profiles").select("id, role, disabled_at").eq("id", user.id).maybeSingle(),
    supabase.from("profiles").select("id, role, disabled_at, full_name, email, is_demo").eq("id", targetId).maybeSingle(),
  ]);
  if (!me || !target || !target.email || !canViewAs(me, target)) return backWith("not-allowed");

  const admin = adminClient();
  if (!admin) return backWith("setup");

  const {
    data: { session: mine },
  } = await supabase.auth.getSession();
  if (!mine?.refresh_token) return go("/login");

  // A one-time sign-in for them, used here and now. Nothing is emailed.
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email: target.email });
  const tokenHash = link?.properties?.hashed_token;
  if (linkError || !tokenHash) {
    console.error("view as: generateLink failed", linkError?.message);
    return backWith("failed");
  }
  const { data: theirs, error: verifyError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "magiclink" });
  const sessionId = theirs.session ? sessionIdOf(theirs.session.access_token) : null;
  if (verifyError || !sessionId) {
    console.error("view as: verifyOtp failed", verifyError?.message);
    await supabase.auth.refreshSession({ refresh_token: mine.refresh_token });
    return backWith("failed");
  }

  const readOnly = !target.is_demo;
  const { data: row, error: logError } = await admin
    .from("view_as_sessions")
    .insert({ staff_id: me.id, target_id: target.id, target_session_id: sessionId, read_only: readOnly })
    .select("id")
    .single();
  if (logError || !row) {
    // Without the record the database can't keep it read-only, so don't stay in their account.
    console.error("view as: could not record the session", logError?.message);
    await supabase.auth.signOut({ scope: "local" });
    await supabase.auth.refreshSession({ refresh_token: mine.refresh_token });
    return backWith("failed");
  }

  const jar = await cookies();
  const options = { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/", maxAge: TWELVE_HOURS };
  jar.set(VIEW_AS_BACK_COOKIE, mine.refresh_token, options);
  jar.set(VIEW_AS_COOKIE, JSON.stringify({ id: row.id, targetId: target.id, name: target.full_name || target.email, readOnly, back }), options);
  return go(target.role === "teacher" ? "/teach" : "/app");
}
