"use server";

import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { enrolmentSchema, parseUserUpdate } from "@/lib/admin";
import { ONLY_ADMINS, whoAmI } from "@/lib/staff";
import { INVALID_EMAIL, isValidEmail } from "@/lib/email";
import { sendMagicLink, sendPasswordResetEmail } from "@/lib/magicLink";

export type Result = { ok: true } | { ok: false; error: string };

export async function updateUser(userId: string, input: unknown): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (me?.role !== "admin") return { ok: false, error: ONLY_ADMINS };

  const parsed = parseUserUpdate(input);
  if (!parsed.ok) return parsed;
  const v = parsed.value;

  if (userId === me.id && v.role !== "admin") return { ok: false, error: "You can't remove your own admin access." };

  // Member or Student follows from their trainings: the database works out which.
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: v.fullName, role: v.role === "person" ? "member" : v.role, membership_comp: v.membershipComp })
    .eq("id", userId);
  if (error) {
    console.error("updateUser failed", error.code, error.message);
    return { ok: false, error: "We couldn't save that. Please try again." };
  }

  revalidatePath("/teach/users", "layout");
  return { ok: true };
}

/** Put someone in a training, or change their place in it (in training or graduated, and their group). */
export async function saveEnrolment(userId: string, input: unknown): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (me?.role !== "admin") return { ok: false, error: ONLY_ADMINS };
  const parsed = enrolmentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const { error } = await supabase
    .from("training_enrolments")
    .upsert({ user_id: userId, training_code: v.training, status: v.status, cohort_id: v.cohortId }, { onConflict: "user_id,training_code" });
  if (error) {
    console.error("saveEnrolment failed", error.code, error.message);
    return {
      ok: false,
      error: error.code === "23514" ? "That group is for a different training." : error.code === "23503" ? "Pick a training from the list." : "We couldn't save that. Please try again.",
    };
  }
  revalidatePath("/teach/users", "layout");
  return { ok: true };
}

/** Take someone out of a training. With no trainings left, they're a Member. */
export async function removeEnrolment(userId: string, training: string): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (me?.role !== "admin") return { ok: false, error: ONLY_ADMINS };
  const { error } = await supabase.from("training_enrolments").delete().eq("user_id", userId).eq("training_code", String(training));
  if (error) {
    console.error("removeEnrolment failed", error.code, error.message);
    return { ok: false, error: "We couldn't save that. Please try again." };
  }
  revalidatePath("/teach/users", "layout");
  return { ok: true };
}

const SENT_FAILED =
  "Approved, but the email didn't go out. They can sign in from the sign-in page, or try Approve again in a minute.";

function refreshUsers() {
  revalidatePath("/teach/users", "layout");
}

/** Approve a waiting request and email the person their sign-in link. */
export async function approveRequest(email: string): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (me?.role !== "admin") return { ok: false, error: ONLY_ADMINS };
  const e = String(email ?? "").trim().toLowerCase();
  const { data: request } = await supabase.from("access_requests").select("email, full_name").eq("email", e).maybeSingle();
  if (!request) return { ok: false, error: "We couldn't find that request." };

  const { error } = await supabase
    .from("access_requests")
    .update({ status: "approved", decided_at: new Date().toISOString(), decided_by: me.id })
    .eq("email", e);
  if (error) {
    console.error("approveRequest failed", error.code, error.message);
    return { ok: false, error: "We couldn't save that. Please try again." };
  }
  refreshUsers();
  const sent = await sendMagicLink(e, request.full_name);
  return sent.ok ? { ok: true } : { ok: false, error: SENT_FAILED };
}

/** Decline quietly: no email goes out, and they keep seeing "your request is in". */
export async function declineRequest(email: string): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (me?.role !== "admin") return { ok: false, error: ONLY_ADMINS };
  const { error } = await supabase
    .from("access_requests")
    .update({ status: "declined", decided_at: new Date().toISOString(), decided_by: me.id })
    .eq("email", String(email ?? "").trim().toLowerCase());
  if (error) {
    console.error("declineRequest failed", error.code, error.message);
    return { ok: false, error: "We couldn't save that. Please try again." };
  }
  refreshUsers();
  return { ok: true };
}

/** Add someone yourself: they're approved straight away and get their sign-in link. */
export async function inviteUser(input: unknown): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (me?.role !== "admin") return { ok: false, error: ONLY_ADMINS };
  const raw = (input ?? {}) as { email?: unknown; fullName?: unknown };
  const email = String(raw.email ?? "").trim().toLowerCase();
  const fullName = String(raw.fullName ?? "").trim().slice(0, 120) || null;
  if (!isValidEmail(email)) return { ok: false, error: INVALID_EMAIL };

  const decided = { status: "approved" as const, decided_at: new Date().toISOString(), decided_by: me.id };
  const { data: existing } = await supabase.from("access_requests").select("email, full_name").eq("email", email).maybeSingle();
  const { error } = existing
    ? await supabase
        .from("access_requests")
        .update({ ...decided, ...(fullName ? { full_name: fullName } : {}) })
        .eq("email", email)
    : await supabase.from("access_requests").insert({ email, full_name: fullName, source: "invite", ...decided });
  if (error) {
    console.error("inviteUser failed", error.code, error.message);
    return { ok: false, error: "We couldn't save that. Please try again." };
  }
  refreshUsers();
  const sent = await sendMagicLink(email, fullName ?? existing?.full_name ?? null);
  return sent.ok ? { ok: true } : { ok: false, error: SENT_FAILED };
}

/** Turn an account off (no access at all; their work is kept) or back on. */
export async function setAccountActive(userId: string, active: boolean): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (me?.role !== "admin") return { ok: false, error: ONLY_ADMINS };
  if (userId === me.id && !active) return { ok: false, error: "You can't turn off your own account." };
  const { error } = await supabase.rpc("set_account_active", { p_user: userId, p_active: Boolean(active) });
  if (error) {
    console.error("setAccountActive failed", error.code, error.message);
    return { ok: false, error: "We couldn't change that. Please try again." };
  }
  refreshUsers();
  return { ok: true };
}

/** Email someone a link to choose a new password. */
export async function sendPasswordResetFor(userId: string): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (me?.role !== "admin") return { ok: false, error: ONLY_ADMINS };
  const { data: person } = await supabase.from("profiles").select("email").eq("id", userId).maybeSingle();
  if (!person?.email) return { ok: false, error: "We couldn't find their email." };
  return sendPasswordResetEmail(person.email);
}

/** Set a temporary password to share with them privately; they can change it in Settings. */
export async function setTemporaryPassword(userId: string, password: string): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (me?.role !== "admin") return { ok: false, error: ONLY_ADMINS };
  const p = String(password ?? "");
  if (p.length < 8) return { ok: false, error: "Please use at least 8 characters." };
  if (p.length > 72) return { ok: false, error: "Please keep it under 72 characters." };
  const { error } = await supabase.rpc("admin_set_password", { p_user: userId, p_password: p });
  if (error) {
    console.error("setTemporaryPassword failed", error.code, error.message);
    return { ok: false, error: "We couldn't set that password. Please try again." };
  }
  return { ok: true };
}

/** Approve a teacher training request (they can then pay) or decline it. */
export async function decideEnrolment(enrolmentId: string, decision: "approved" | "declined"): Promise<Result> {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  if (me?.role !== "admin") return { ok: false, error: ONLY_ADMINS };
  if (decision !== "approved" && decision !== "declined") return { ok: false, error: "Please approve or decline." };
  const { data: e } = await supabase.from("enrolments").select("status").eq("id", enrolmentId).maybeSingle();
  if (!e) return { ok: false, error: "We couldn't find that request." };
  if (e.status === "enrolled") return { ok: false, error: "They've already paid, so this one is settled." };
  const { error } = await supabase
    .from("enrolments")
    .update({ status: decision, decided_at: new Date().toISOString(), decided_by: me.id })
    .eq("id", enrolmentId);
  if (error) {
    console.error("decideEnrolment failed", error.code, error.message);
    return { ok: false, error: "We couldn't save that. Please try again." };
  }
  refreshUsers();
  return { ok: true };
}
