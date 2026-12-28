"use server";

import { createServerClient } from "@/lib/supabase/server";
import { INVALID_EMAIL, isValidEmail } from "@/lib/email";
import { sendMagicLink, sendPasswordResetEmail } from "@/lib/magicLink";
import { cookies } from "next/headers";
import { NEXT_COOKIE, safeNext } from "@/lib/next-path";
import { adminClient } from "@/lib/supabase/admin";
import { filledByScript, parseSignup, type SignupField } from "@/lib/signup";
import { looksLikeBot } from "@/lib/bot-check";

const ACCOUNT_OFF = "This account is turned off. If you think that's a mistake, please contact the school.";

export type SignInResult = { ok: true; pending: boolean } | { ok: false; error: string };

/**
 * Approved people (and everyone who already has an account) get a sign-in link.
 * Anyone else is noted as a request for an admin to approve, and no email is sent.
 */
export async function sendSignInLink(formData: FormData): Promise<SignInResult> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!isValidEmail(email)) return { ok: false, error: INVALID_EMAIL };

  const supabase = await createServerClient();
  const { data: gate, error } = await supabase.rpc("sign_in_gate", { p_email: email });
  if (error) {
    console.error("sign_in_gate failed", error.code, error.message);
    return { ok: false, error: "We couldn't send the link. Please try again in a minute." };
  }
  if (gate === "invalid") return { ok: false, error: INVALID_EMAIL };
  if (gate === "off") return { ok: false, error: ACCOUNT_OFF };
  if (gate !== "ok") return { ok: true, pending: true };

  const sent = await sendMagicLink(email);
  if (sent.ok) await rememberNext(formData);
  return sent.ok ? { ok: true, pending: false } : sent;
}

/** Where the emailed link should land on this device, such as the Cue Coach. */
async function rememberNext(formData: FormData) {
  const next = safeNext(String(formData.get("next") ?? ""));
  if (next !== "/app") {
    (await cookies()).set(NEXT_COOKIE, next, { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 60 * 60 * 24 });
  }
}

/** Lets someone waiting for approval tell us who they are. */
export async function requestAccessName(email: string, name: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const e = String(email ?? "").trim().toLowerCase();
  const n = String(name ?? "").trim().slice(0, 120);
  if (!isValidEmail(e) || !n) return { ok: false, error: "Please add your name." };
  const supabase = await createServerClient();
  const { error } = await supabase.rpc("sign_in_gate", { p_email: e, p_name: n });
  if (error) return { ok: false, error: "We couldn't save that. Please try again." };
  return { ok: true };
}

/** Signs in with a password. */
export async function signInWithPassword(formData: FormData): Promise<{ ok: true } | { ok: false; error: string }> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!isValidEmail(email)) return { ok: false, error: INVALID_EMAIL };
  if (!password) return { ok: false, error: "Please enter your password." };
  const supabase = await createServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "user_banned") return { ok: false, error: ACCOUNT_OFF };
    if (error.code !== "invalid_credentials") console.error("signInWithPassword failed", error.code, error.message);
    return { ok: false, error: "That email and password don't match. Try again, or email yourself a sign-in link." };
  }
  return { ok: true };
}

/** Emails a link to choose a new password. Says the same whether or not the address has an account. */
export async function resetPassword(raw: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const email = String(raw ?? "").trim().toLowerCase();
  if (!isValidEmail(email)) return { ok: false, error: INVALID_EMAIL };
  return sendPasswordResetEmail(email);
}

export type RegisterResult = { ok: true; next: string } | { ok: false; error: string; field?: SignupField };

const TRY_AGAIN = "We couldn't make your account. Please try again in a minute.";

/**
 * Makes a free account with a password and signs the person in straight away: no waiting for an email.
 * They verify their email later, from the banner in the app.
 */
export async function registerAccount(formData: FormData): Promise<RegisterResult> {
  const parsed = parseSignup(formData);
  if (!parsed.ok) return parsed;
  const { name, email, password, phone } = parsed.value;
  if (filledByScript(formData)) return { ok: false, error: TRY_AGAIN };
  // Noted only (see looksLikeBot), so we can see whether bots try.
  if (await looksLikeBot()) console.warn("registerAccount: BotID flagged a sign-up", email.split("@")[1]);

  const supabase = await createServerClient();
  const { data: gate, error } = await supabase.rpc("sign_in_gate", { p_email: email, p_name: name });
  if (error) {
    console.error("sign_in_gate failed", error.code, error.message);
    return { ok: false, error: TRY_AGAIN };
  }
  if (gate === "invalid") return { ok: false, error: INVALID_EMAIL, field: "email" };
  if (gate === "off") return { ok: false, error: ACCOUNT_OFF };
  if (gate !== "ok") return { ok: false, error: "We can't make an account for that email. If you think that's a mistake, please contact the school." };

  // Signing up for the Cue Coach: the account remembers it, so it opens in the Coach.
  const next = safeNext(String(formData.get("next") ?? ""));
  const metadata: Record<string, string> = { full_name: name };
  if (phone) metadata.contact_phone = phone;
  if (next === "/app/coach") metadata.signup_for = "cue-coach";

  const admin = adminClient();
  if (admin) {
    // Made here, already confirmed, so no confirmation email is needed before they can sign in.
    const { error: createError } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: metadata });
    if (createError) {
      if (createError.code === "email_exists" || createError.code === "user_already_exists") return { ok: false, error: ALREADY, field: "email" };
      if (createError.code === "weak_password") return { ok: false, error: WEAK, field: "password" };
      console.error("registerAccount: createUser failed", createError.code, createError.message);
      return { ok: false, error: TRY_AGAIN };
    }
  } else {
    // Without the secret key (a preview), Supabase's own sign-up; it may still ask them to confirm by email.
    const { data, error: signUpError } = await supabase.auth.signUp({ email, password, options: { data: metadata } });
    if (signUpError) {
      if (signUpError.code === "user_already_exists") return { ok: false, error: ALREADY, field: "email" };
      if (signUpError.code === "weak_password") return { ok: false, error: WEAK, field: "password" };
      console.error("registerAccount: signUp failed", signUpError.code, signUpError.message);
      return { ok: false, error: TRY_AGAIN };
    }
    if (data?.session) return { ok: true, next };
  }

  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) {
    console.error("registerAccount: sign in failed", signInError.code, signInError.message);
    return { ok: false, error: "Your account is ready. Please log in with your email and password." };
  }
  return { ok: true, next };
}

const ALREADY = "There's already an account for this email. Please log in instead, or choose \u201cForgot your password?\u201d there.";
const WEAK = "That password is too easy to guess. Please try a longer one.";
