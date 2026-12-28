import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { siteUrl } from "@/lib/site";

/**
 * Emails a sign-in link that works on any device, whoever asks for it (the person, or an admin
 * approving them). The link carries the session in its #fragment, which /auth/confirm picks up,
 * so nothing has to be stored in the asking browser first.
 */
function linkClient() {
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Emails a link to choose a new password; /auth/confirm sends it on to Settings. */
export async function sendPasswordResetEmail(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await linkClient().auth.resetPasswordForEmail(email, { redirectTo: `${siteUrl()}/auth/callback` });
  if (error) {
    console.error("sendPasswordResetEmail failed", error.status, error.message);
    return { ok: false, error: "We couldn't send the link. Please try again in a minute." };
  }
  return { ok: true };
}

export async function sendMagicLink(
  email: string,
  name?: string | null,
  extra?: Record<string, string>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await linkClient().auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: `${siteUrl()}/auth/callback`,
      ...(name || extra ? { data: { ...(name ? { full_name: name } : {}), ...extra } } : {}),
    },
  });
  if (error) {
    console.error("sendMagicLink failed", error.status, error.message);
    return { ok: false, error: "We couldn't send the link. Please try again in a minute." };
  }
  return { ok: true };
}
