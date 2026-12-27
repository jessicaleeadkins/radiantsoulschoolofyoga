"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerClient } from "@/lib/supabase/server";
import { parseAudience, type Audience } from "@/lib/messages";

type Supabase = Awaited<ReturnType<typeof createServerClient>>;

const startSchema = z.object({
  to: z.string().min(1, "Please choose who the message is for."),
  subject: z.string().trim().min(1, "Please add a subject.").max(120, "Please keep the subject under 120 characters."),
  body: z.string().trim().min(1, "Please write a message.").max(5000, "Please keep it under 5,000 characters."),
});
const replySchema = z.string().trim().min(1, "Please write a message.").max(5000, "Please keep it under 5,000 characters.");

// The database's own messages for these are written for people; anything else gets a general one.
function failed(error: { code?: string; message: string }): { ok: false; error: string } {
  if (error.code === "22023" || error.code === "P0002") return { ok: false, error: error.message };
  if (error.code === "42501" && /read-only/i.test(error.message)) return { ok: false, error: "View as is read-only, so messages can't be sent." };
  if (error.code === "42501" && /students/i.test(error.message)) return { ok: false, error: error.message };
  console.error("message action failed", error.code, error.message);
  return { ok: false, error: "We couldn't send that. Please try again." };
}

/** The people in an audience: members and students with active accounts. */
async function recipients(supabase: Supabase, audience: Audience): Promise<string[]> {
  let ids: string[] = [];
  if (audience.kind === "person") ids = [audience.id];
  else if (audience.kind === "members") {
    const { data } = await supabase.from("profiles").select("id").eq("level", "member");
    ids = (data ?? []).map((r) => r.id);
  } else {
    let q = supabase.from("training_enrolments").select("user_id");
    if (audience.kind === "cohort") q = q.eq("cohort_id", audience.id).eq("status", "active");
    if (audience.kind === "training") q = q.eq("training_code", audience.code).eq("status", "active");
    if (audience.kind === "graduates") q = q.eq("training_code", audience.code).eq("status", "graduated");
    if (audience.kind === "students") q = q.eq("status", "active");
    const { data } = await q;
    ids = (data ?? []).map((r) => r.user_id);
  }
  ids = [...new Set(ids)];
  if (ids.length === 0) return [];
  // Staff in a training, and turned-off accounts, don't get group messages.
  const { data: people } = await supabase.from("profiles").select("id").in("id", ids).in("role", ["member", "student"]).is("disabled_at", null);
  return (people ?? []).map((p) => p.id);
}

/** Start a conversation. Staff: one person or a group. Students: one teacher or admin. */
export async function startMessage(input: unknown): Promise<{ ok: true; id: string | null; count: number } | { ok: false; error: string }> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const parsed = startSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { data: me } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (!me) return { ok: false, error: "Please sign in again." };
  const staff = me.role === "teacher" || me.role === "admin";

  const audience = parseAudience(parsed.data.to);
  if (!audience || (!staff && audience.kind !== "person")) return { ok: false, error: "Please choose who the message is for." };
  const to = staff ? await recipients(supabase, audience) : audience.kind === "person" ? [audience.id] : [];
  if (to.length === 0) return { ok: false, error: "There's no one in that group yet." };
  if (to.length > 500) return { ok: false, error: "A message can go to up to 500 people at once." };

  const { data, error } = await supabase.rpc("start_message", { p_to: to, p_subject: parsed.data.subject, p_body: parsed.data.body });
  if (error) return failed(error);
  const made = (data as string[] | null) ?? [];
  revalidatePath("/app/messages");
  return { ok: true, id: made.length === 1 ? made[0] : null, count: made.length };
}

export async function replyMessage(threadId: string, body: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  const parsed = replySchema.safeParse(body);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { error } = await supabase.rpc("reply_message", { p_thread: threadId, p_body: parsed.data });
  if (error) return failed(error);
  revalidatePath(`/app/messages/${threadId}`);
  revalidatePath("/app/messages");
  return { ok: true };
}
