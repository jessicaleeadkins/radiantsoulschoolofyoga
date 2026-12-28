// The Asana Lab form, checked on the server.
import { z } from "zod";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const list = (v: unknown) => (Array.isArray(v) ? v : typeof v === "string" && v ? v.split(",") : []);

export const labSchema = z.object({
  title: z.string().trim().min(1, "Give the lab a name.").max(120, "Please keep the name under 120 characters."),
  heldOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the date."),
  minutes: z.coerce
    .number({ message: "Enter how long it ran, in minutes." })
    .int("Enter whole minutes.")
    .min(1, "Enter how long it ran, in minutes.")
    .max(600, "A lab can be up to 600 minutes."),
  trainings: z.preprocess(list, z.array(z.string().regex(/^[A-Za-z0-9_-]{1,40}$/)).min(1, "Pick the training it counts for.")),
  cohortId: z.preprocess((v) => (v === "" || v == null ? null : v), z.string().regex(UUID).nullable()),
  guests: z.preprocess((v) => (v === "" || v == null ? 0 : v), z.coerce.number().int().min(0, "Guests can't be negative.").max(500)),
  note: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.string().max(500, "Please keep the note under 500 characters.").nullable()),
});
export type LabInput = z.infer<typeof labSchema>;
