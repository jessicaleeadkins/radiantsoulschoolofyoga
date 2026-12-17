import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

/**
 * Supabase with the admin (service role) key: server code only, never sent to a browser. Used for View as,
 * which opens a session for another person and records it. Null until SUPABASE_SERVICE_ROLE_KEY is set.
 */
export function adminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || typeof window !== "undefined") return null;
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const hasAdminKey = () => Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
