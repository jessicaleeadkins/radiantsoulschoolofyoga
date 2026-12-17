import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

/**
 * Supabase with the admin (service role) key: server code only, never sent to a browser. Used for View as,
 * which opens a session for another person and records it. Null until a secret key is set: SUPABASE_SECRET_KEY
 * (Supabase's newer sb_secret_ keys) or SUPABASE_SERVICE_ROLE_KEY (the older name).
 */
const secretKey = () => process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

export function adminClient() {
  const key = secretKey();
  if (!key || typeof window !== "undefined") return null;
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const hasAdminKey = () => Boolean(secretKey());
