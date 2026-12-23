"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerClient } from "@/lib/supabase/server";
import { toEmbedUrl } from "@/lib/embeds";
import { schoolLocalToUtc } from "@/lib/live";
import { occurrences, type Recurrence } from "@/lib/recurrence";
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
  kind: z.enum(["class", "workshop"]).default("class"),
  priceDollars: z
    .string()
    .optional()
    .transform((v, ctx) => {
      const t = (v ?? "").replace(/[$,\s]/g, "");
      if (!t) return null;
      if (!/^\d+(\.\d{1,2})?$/.test(t)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Please enter the price in dollars, like 15." });
        return z.NEVER;
      }
      return Math.round(Number(t) * 100);
    }),
  inPerson: z.preprocess((v) => v === "on" || v === true || v === "true", z.boolean()).default(false),
  location: optionalText(300),
});

const repeatSchema = z.object({
  repeat: z.enum(["none", "daily", "weekly", "monthly"]).default("none"),
  every: z.coerce.number().int().min(1, "Repeat at least every 1.").max(52, "Repeat at most every 52.").default(1),
  weekdays: z.preprocess(
    (v) => (v === undefined || v === "" ? [] : Array.isArray(v) ? v : [v]),
    z.array(z.coerce.number().int().min(0).max(6)),
  ),
  monthlyBy: z.enum(["date", "weekday"]).default("date"),
  until: z.string().optional(),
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

export async function updateAnnouncement(id: string, input: unknown): Promise<Result> {
  const { supabase, me } = await staff();
  if (!me) return { ok: false, error: ONLY_TEACHERS };
  const parsed = announcementSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;
  const { error } = await supabase
    .from("announcements")
    .update({ title: v.title, body: v.body, audience: v.audience, link_url: v.linkUrl })
    .eq("id", id);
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
  const rep = repeatSchema.safeParse(input);
  if (!rep.success) return { ok: false, error: rep.error.issues[0].message };
  const v = parsed.data;
  const r = rep.data;
  const local = String((input as { startsAt?: string }).startsAt);

  const row = (startsAt: string, seriesId: string | null) => ({
    id: crypto.randomUUID(),
    title: v.title,
    description: v.description,
    starts_at: startsAt,
    duration_minutes: v.durationMinutes,
    access: v.access,
    kind: v.kind,
    price_cents: v.priceDollars,
    in_person: v.inPerson,
    location: v.location,
    created_by: me.id,
    series_id: seriesId,
  });

  let classes: ReturnType<typeof row>[];
  let seriesId: string | null = null;
  if (r.repeat === "none") {
    classes = [row(v.startsAt, null)];
  } else {
    if (!r.until || !/^\d{4}-\d{2}-\d{2}$/.test(r.until)) return { ok: false, error: "Pick the last day it repeats." };
    if (r.until < local.slice(0, 10)) return { ok: false, error: "The last day has to be on or after the first class." };
    const rule: Recurrence = { freq: r.repeat, interval: r.every, weekdays: r.weekdays, monthlyBy: r.monthlyBy, until: r.until };
    const dates = occurrences(local, rule);
    if (dates.length === 0) return { ok: false, error: "No classes fall between the start and the last day. Check the days you picked." };
    seriesId = crypto.randomUUID();
    const { error } = await supabase.from("live_class_series").insert({
      id: seriesId,
      freq: r.repeat,
      every: r.every,
      weekdays: r.weekdays,
      monthly_by: r.monthlyBy,
      until: r.until,
      created_by: me.id,
    });
    if (error) return failed(error);
    classes = dates.map((d) => row(schoolLocalToUtc(d)!, seriesId));
  }

  const { error } = await supabase.from("live_classes").insert(classes);
  if (error) return failed(error);
  const links = await supabase.from("live_class_links").insert(classes.map((c) => ({ class_id: c.id, join_url: v.joinUrl })));
  if (links.error) {
    if (seriesId) await supabase.from("live_class_series").delete().eq("id", seriesId);
    for (const c of classes) await supabase.from("live_classes").delete().eq("id", c.id);
    return failed(links.error);
  }
  refresh();
  return { ok: true };
}

type Scope = "one" | "later";

/** Edit one class, or this class and every later class in its series (each keeps its own date, moved by the same amount). */
export async function updateLiveClass(id: string, input: unknown, scope: Scope = "one"): Promise<Result> {
  const { supabase, me } = await staff();
  if (!me) return { ok: false, error: ONLY_TEACHERS };
  const parsed = liveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const v = parsed.data;

  const { data: current } = await supabase.from("live_classes").select("id, series_id, starts_at").eq("id", id).maybeSingle();
  if (!current) return { ok: false, error: "We couldn't find that class." };
  const fields = {
    title: v.title,
    description: v.description,
    duration_minutes: v.durationMinutes,
    access: v.access,
    kind: v.kind,
    price_cents: v.priceDollars,
    in_person: v.inPerson,
    location: v.location,
  };

  if (scope === "one" || !current.series_id) {
    const { error } = await supabase.from("live_classes").update({ ...fields, starts_at: v.startsAt }).eq("id", id);
    if (error) return failed(error);
    const link = await supabase.from("live_class_links").update({ join_url: v.joinUrl }).eq("class_id", id);
    if (link.error) return failed(link.error);
    refresh();
    return { ok: true };
  }

  const shift = new Date(v.startsAt).getTime() - new Date(current.starts_at).getTime();
  const { data: later } = await supabase
    .from("live_classes")
    .select("id, starts_at")
    .eq("series_id", current.series_id)
    .gte("starts_at", current.starts_at);
  const rows = later ?? [];
  for (const c of rows) {
    const { error } = await supabase
      .from("live_classes")
      .update({ ...fields, starts_at: new Date(new Date(c.starts_at).getTime() + shift).toISOString() })
      .eq("id", c.id);
    if (error) return failed(error);
  }
  const link = await supabase
    .from("live_class_links")
    .update({ join_url: v.joinUrl })
    .in(
      "class_id",
      rows.map((c) => c.id),
    );
  if (link.error) return failed(link.error);
  refresh();
  return { ok: true };
}

export async function deleteLiveClass(id: string, scope: Scope = "one"): Promise<Result> {
  const { supabase, me } = await staff();
  if (!me) return { ok: false, error: ONLY_TEACHERS };
  const { data: current } = await supabase.from("live_classes").select("id, series_id, starts_at").eq("id", id).maybeSingle();
  if (!current) return { ok: false, error: "We couldn't find that class." };
  const query =
    scope === "later" && current.series_id
      ? supabase.from("live_classes").delete().eq("series_id", current.series_id).gte("starts_at", current.starts_at)
      : supabase.from("live_classes").delete().eq("id", id);
  const { error } = await query;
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
    // Recordings go in for members; the teacher can make up to 5 videos free in the library.
    access: "members",
    created_by: me.id,
  });
  if (error) return failed(error);
  const linked = await supabase.from("live_classes").update({ recording_class_id: libraryId }).eq("id", classId);
  if (linked.error) return failed(linked.error);
  refresh();
  return { ok: true };
}
