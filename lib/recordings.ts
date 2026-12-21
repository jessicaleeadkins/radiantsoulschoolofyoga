// Recorded lectures: YouTube recordings of training sessions, watched any time.
import { z } from "zod";
import { toEmbedUrl } from "@/lib/embeds";

export type Recording = {
  id: string;
  program: "200HR" | "300HR";
  moduleId: string | null;
  title: string;
  description: string;
  url: string;
  minutes: number;
  categoryId: string | null;
  recordedOn: string | null;
  sort: number;
  published: boolean;
};

/** "1 hr 30 min", "45 min". */
export function lengthLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

/** "1.5 hours": what watching it through adds to someone's hours. */
export function hoursLabel(minutes: number): string {
  const h = Math.round((minutes / 60) * 100) / 100;
  return `${h} ${h === 1 ? "hour" : "hours"}`;
}

/** It counts once it has played for 90% of its length (by the video's own length when known). */
export function secondsToFinish(minutes: number, videoSeconds?: number | null): number {
  const length = videoSeconds && videoSeconds > 0 ? videoSeconds : minutes * 60;
  return Math.max(30, Math.round(length * 0.9));
}

export const recordingSchema = z.object({
  title: z.string().trim().min(1, "Give the recording a title.").max(200, "Please keep the title under 200 characters."),
  description: z.string().trim().max(4000, "Please keep the description under 4,000 characters.").default(""),
  url: z
    .string()
    .trim()
    .refine((u) => toEmbedUrl("youtube", u) !== null, "Paste the recording's YouTube link (a youtube.com or youtu.be address)."),
  minutes: z.coerce
    .number({ invalid_type_error: "How long is it, in minutes?" })
    .int("Use whole minutes.")
    .min(1, "How long is it, in minutes?")
    .max(600, "Recordings can be up to 600 minutes."),
  categoryId: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.string().uuid().nullable()),
  recordedOn: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date.").nullable()),
  published: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()),
  program: z.enum(["200HR", "300HR"], { errorMap: () => ({ message: "Pick the training." }) }),
  moduleId: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.string().uuid().nullable()),
});
