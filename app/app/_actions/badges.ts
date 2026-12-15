"use server";

import { createServerClient } from "@/lib/supabase/server";

/** Fresh tab numbers. The header asks again after each page change, since the layout around it doesn't re-render. */
export async function loadBadges(): Promise<Record<string, number>> {
  const supabase = await createServerClient();
  const { data } = await supabase.rpc("my_badges");
  return (data ?? {}) as Record<string, number>;
}
