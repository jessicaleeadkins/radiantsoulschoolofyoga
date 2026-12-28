"use server";

import { createServerClient } from "@/lib/supabase/server";
import { sendMagicLink } from "@/lib/magicLink";

/** Emails the signed-in person a sign-in link; opening it verifies their email. */
export async function sendVerificationLink(): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { ok: false, error: "Please sign in again." };
  return sendMagicLink(user.email);
}
