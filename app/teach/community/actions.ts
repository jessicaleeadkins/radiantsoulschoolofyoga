"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerClient } from "@/lib/supabase/server";
import { toEmbedUrl } from "@/lib/embeds";
import { schoolLocalToUtc } from "@/lib/live";
import { ONLY_TEACHERS, isStaffRoleName, whoAmI } from "@/lib/staff";

export type Result = { ok: true } | { ok: false; error: string };

const HTTPS = "Links need to start with https://";
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);

const announcementSchema = z.object({
  title: z.string().trim().min(1, "Add a title.").max(200, "Please keep the title under 200 characters."),
  body: z.string().trim().min(1, "Write the announcement.").max(4000, "Please keep it under 4,000 characters."),
  audience: z.enum(["everyone", "members", "trainees"], { errorMap: () => ({ message: "Pick who sees it." }) }),
  linkUrl: optionalText(500).refine((v) => v === null || v.startsWith("https://"), HTTPS),
});

const liveSchema = z.object({
  title: z.string().trim().min(1, "Add a title.").max(200, "Please keep the title under 200 characters."),
  startsAt: z.string().transform((v, ctx) => {
    const iso = schoolLocalToUtc(v);
    if (!iso) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Pick a day and time." });
      return z.NEVER;
    }
    return iso;
  }),
  durationMinutes: z.coerce
    .number({ invalid_type_error: "Please enter the length in minutes." })
    .int("Please enter a whole number.")
    .min(5, "Classes are 5 to 300 minutes.")
    .max(300, "Classes are 5 to 300 minutes."),
  access: z.enum(["free", "members"], { errorMap: () => ({ message: "Pick who can join." }) }),
  joinUrl: z.string().trim().url("Paste the class link.").refine((v) => v.startsWith("https://"), HTTPS),
  description: optionalText(2000),
});

async function staff() {
  const supabase = await createServerClient();
  const me = await whoAmI(supabase);
  return { supabase, me: isStaffRoleName(me?.role) ? me : null };
}

function failed(error: { code?: string; message: string }): Result {
  console.error("community action failed", error.code, error.message);
  return { ok: false, error: "We couldn't save that. Please try again." };
}

function refresh() {
  for (const p of ["/teach/announcements", "/teach/classes", "/app", "/app/community", "/app/classes", "/app/library", "/teach/library"]) {
    revalidatePath(p);
  }
}

export async function postAnnouncement(input: unknown): Promise<Result> {
  const { supabase, me } = await staff();
  if (!me) return { ok: false, error: ONLY_TEACHERS };
  const parsed = announcementSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const { error } = await supabase
    .from("announcements")
    .insert({ title: v.title, body: v.body, audience: v.audience, link_url: v.linkUrl, created_by: me.id });
  if (error) return failed(error);
  refresh();
  return { ok: true };
}

export async function setAnnouncementPublished(id: string, published: boolean): Promise<Result> {
  const { supabase, me } = await staff();
  if (!me) return { ok: false, error: ONLY_TEACHERS };
  const { error } = await supabase.from("announcements").update({ published: Boolean(published) }).eq("id", id);
  if (error) return failed(error);
  refresh();
  return { ok: true };
}

export async function deleteAnnouncement(id: string): Promise<Result> {
  const { supabase, me } = await staff();
  if (!me) return { ok: false, error: ONLY_TEACHERS };
  const { error } = await supabase.from("announcements").delete().eq("id", id);
  if (error) return failed(error);
  refresh();
  return { ok: true };
}

export async function addLiveClass(input: unknown): Promise<Result> {
  const { supabase, me } = await staff();
  if (!me) return { ok: false, error: ONLY_TEACHERS };
  const parsed = liveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const id = crypto.randomUUID();
  const { error } = await supabase.from("live_classes").insert({
    id,
    title: v.title,
    description: v.description,
    starts_at: v.startsAt,
    duration_minutes: v.durationMinutes,
    access: v.access,
    created_by: me.id,
  });
  if (error) return failed(error);
  const link = await supabase.from("live_class_links").insert({ class_id: id, join_url: v.joinUrl });
  if (link.error) {
    await supabase.from("live_classes").delete().eq("id", id);
    return failed(link.error);
  }
  refresh();
  return { ok: true };
}

export async function deleteLiveClass(id: string): Promise<Result> {
  const { supabase, me } = await staff();
  if (!me) return { ok: false, error: ONLY_TEACHERS };
  const { error } = await supabase.from("live_classes").delete().eq("id", id);
  if (error) return failed(error);
  refresh();
  return { ok: true };
}

/** Turn a finished live class into a Class Library video with the same title and access. */
export async function addRecording(classId: string, url: string): Promise<Result> {
  const { supabase, me } = await staff();
  if (!me) return { ok: false, error: ONLY_TEACHERS };
  const clean = String(url ?? "").trim();
  if (!toEmbedUrl("youtube", clean)) return { ok: false, error: "That doesn't look like a YouTube link." };

  const { data: cls, error: readError } = await supabase
    .from("live_classes")
    .select("id, title, description, duration_minutes, access")
    .eq("id", classId)
    .single();
  if (readError || !cls) return { ok: false, error: "We couldn't find that class." };

  const libraryId = crypto.randomUUID();
  const { error } = await supabase.from("library_classes").insert({
    id: libraryId,
    title: cls.title,
    url: clean,
    description: cls.description ?? null,
    duration_minutes: cls.duration_minutes ?? null,
    access: cls.access,
    created_by: me.id,
  });
  if (error) return failed(error);
  const linked = await supabase.from("live_classes").update({ recording_class_id: libraryId }).eq("id", classId);
  if (linked.error) return failed(linked.error);
  refresh();
  return { ok: true };
}
