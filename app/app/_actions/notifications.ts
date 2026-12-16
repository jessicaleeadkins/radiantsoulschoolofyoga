"use server";

import { createServerClient } from "@/lib/supabase/server";

export type BellItem = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  href: string;
  read_at: string | null;
  created_at: string;
};

type Done = { ok: true } | { ok: false; error: string };
const FAILED: Done = { ok: false, error: "We couldn't update that. Please try again." };

/** How many are unread, after adding modules that just opened and classes starting soon. */
export async function bellCount(): Promise<number> {
  const supabase = await createServerClient();
  const { data, error } = await supabase.rpc("sync_my_notifications");
  if (error) {
    console.error("sync_my_notifications failed", error.message);
    return 0;
  }
  return (data as number | null) ?? 0;
}

/** The newest 50, read ones included (greyed), removed ones left out. */
export async function loadNotifications(): Promise<BellItem[]> {
  const supabase = await createServerClient();
  await supabase.rpc("sync_my_notifications");
  const { data, error } = await supabase
    .from("notifications")
    .select("id, kind, title, body, href, read_at, created_at")
    .is("dismissed_at", null)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    console.error("loadNotifications failed", error.message);
    return [];
  }
  return data ?? [];
}

export async function markRead(id: string): Promise<Done> {
  const supabase = await createServerClient();
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).is("read_at", null);
  return error ? FAILED : { ok: true };
}

export async function markAllRead(): Promise<Done> {
  const supabase = await createServerClient();
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null).is("dismissed_at", null);
  return error ? FAILED : { ok: true };
}

/** The ×: takes it off the list for good. */
export async function dismiss(id: string): Promise<Done> {
  const supabase = await createServerClient();
  const { error } = await supabase.from("notifications").update({ dismissed_at: new Date().toISOString() }).eq("id", id);
  return error ? FAILED : { ok: true };
}

export async function clearAll(): Promise<Done> {
  const supabase = await createServerClient();
  const { error } = await supabase.from("notifications").update({ dismissed_at: new Date().toISOString() }).is("dismissed_at", null);
  return error ? FAILED : { ok: true };
}
