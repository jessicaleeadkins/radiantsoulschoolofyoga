"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerClient } from "@/lib/supabase/server";
import { isSchoolMember } from "@/lib/community";
import { ONLY_TEACHERS, isStaffRoleName } from "@/lib/staff";

type Result = { ok: true } | { ok: false; error: string };

const postSchema = z.object({
  title: z.string().trim().min(1, "Give your question a title.").max(200, "Please keep the title under 200 characters."),
  body: z.string().trim().min(1, "Write your question.").max(5000, "Please keep it under 5,000 characters."),
  space: z.enum(["school", "everyone"]).default("everyone"),
  private: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()),
});
const replySchema = z.string().trim().min(1, "Write a reply.").max(5000, "Please keep it under 5,000 characters.");

async function me() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null };
  const { data: profile } = await supabase.from("profiles").select("id, role, level").eq("id", user.id).maybeSingle();
  return { supabase, user, profile };
}

function failed(error: { code?: string; message: string }): { ok: false; error: string } {
  console.error("forum action failed", error.code, error.message);
  return { ok: false, error: "We couldn't save that. Please try again." };
}

export async function createPost(input: unknown): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const { supabase, user, profile } = await me();
  if (!user || !profile) return { ok: false, error: "Please sign in again." };
  const parsed = postSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  if (v.space === "school" && !isSchoolMember(profile.level, profile.role)) {
    return { ok: false, error: "The School space is for students and alumni." };
  }
  const id = crypto.randomUUID();
  const { error } = await supabase
    .from("forum_posts")
    .insert({ id, author_id: user.id, space: v.space, title: v.title, body: v.body, private: v.private });
  if (error) return failed(error);
  revalidatePath("/app/community");
  return { ok: true, id };
}

export async function createReply(postId: string, body: string): Promise<Result> {
  const { supabase, user } = await me();
  if (!user) return { ok: false, error: "Please sign in again." };
  const parsed = replySchema.safeParse(body);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { error } = await supabase.from("forum_replies").insert({ post_id: postId, author_id: user.id, body: parsed.data });
  if (error) return failed(error);
  revalidatePath(`/app/community/${postId}`);
  revalidatePath("/app/community");
  return { ok: true };
}

export async function deletePost(postId: string): Promise<Result> {
  const { supabase, user } = await me();
  if (!user) return { ok: false, error: "Please sign in again." };
  // Row-level security lets only the author or a teacher delete.
  const { error } = await supabase.from("forum_posts").delete().eq("id", postId);
  if (error) return failed(error);
  revalidatePath("/app/community");
  return { ok: true };
}

export async function deleteReply(replyId: string, postId: string): Promise<Result> {
  const { supabase, user } = await me();
  if (!user) return { ok: false, error: "Please sign in again." };
  const { error } = await supabase.from("forum_replies").delete().eq("id", replyId);
  if (error) return failed(error);
  revalidatePath(`/app/community/${postId}`);
  return { ok: true };
}

export async function setPinned(postId: string, pinned: boolean): Promise<Result> {
  const { supabase, profile } = await me();
  if (!isStaffRoleName(profile?.role)) return { ok: false, error: ONLY_TEACHERS };
  const { error } = await supabase.from("forum_posts").update({ pinned: Boolean(pinned) }).eq("id", postId);
  if (error) return failed(error);
  revalidatePath("/app/community");
  revalidatePath(`/app/community/${postId}`);
  return { ok: true };
}
