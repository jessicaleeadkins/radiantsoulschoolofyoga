import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import type { Profile } from "@/lib/auth";
import type { Audience } from "@/lib/guide";

type Client = SupabaseClient<Database>;

/** Whether at least one row matches; a failed count reads as not yet. */
async function any(query: PromiseLike<{ count: number | null; error: unknown }>): Promise<boolean> {
  const { count, error } = await query;
  return !error && (count ?? 0) > 0;
}

/** Which Getting started items the app has already seen this person do. Items without a check are ticked by hand. */
export async function loadGuideSeen(supabase: Client, me: Profile, audience: Audience): Promise<Record<string, boolean>> {
  // Counts only; row-level security limits each count to what this person may see.
  const db = supabase as unknown as SupabaseClient;
  const mine = (table: string, column = "user_id") => db.from(table).select("*", { count: "exact", head: true }).eq(column, me.id);

  const notifications = any(mine("notification_settings"));
  if (audience === "teacher") {
    const [n, reviewed, confirmed, challenge, announcement, live, answered] = await Promise.all([
      notifications,
      any(mine("submissions", "reviewed_by")),
      any(mine("practice_logs", "reviewed_by")),
      any(mine("coach_challenges", "created_by")),
      any(mine("announcements", "created_by")),
      any(mine("live_classes", "created_by")),
      any(mine("forum_replies", "author_id")),
    ]);
    return {
      notifications: n,
      teach_menu: me.teach_menu_tabs !== null,
      review_work: reviewed,
      approve_hours: confirmed,
      challenge,
      announcement,
      live_class: live,
      answer: answered,
    };
  }

  const [n, reserved, bought, posted] = await Promise.all([
    notifications,
    any(mine("class_reservations")),
    any(mine("purchases").in("kind", ["class", "workshop"])),
    any(mine("forum_posts", "author_id")),
  ]);
  const common = { notifications: n, menu: me.menu_tabs !== null, classes: reserved || bought, community: posted, ask: posted };
  if (audience === "free") {
    const video = await any(mine("purchases").in("kind", ["library", "library_rental"]));
    return { ...common, preview: video, membership: me.level !== "free" };
  }
  if (audience === "member") {
    const favorite = await any(mine("library_favorites"));
    return { ...common, library: favorite, practice_goal: me.practice_goal !== null };
  }

  const [opened, sent, returned, coached, logged] = await Promise.all([
    any(mine("lesson_progress")),
    any(mine("submissions")),
    any(mine("submissions").in("status", ["passed", "needs_revision"])),
    any(mine("coach_sessions").eq("status", "done")),
    any(mine("practice_logs")),
  ]);
  return { ...common, module: opened, submit: sent, feedback: returned, coach: coached, hours: logged, study_goal: me.study_goal !== null };
}
