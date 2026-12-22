import { cache } from "react";
import { createServerClient } from "@/lib/supabase/server";
import { requiredMinutes, type Pacing, type Training, type TrainingKind } from "@/lib/trainings";

type Row = {
  code: string;
  name: string;
  short_name: string;
  kind: string;
  pacing: string;
  hours: number | null;
  ce_hours: number | null;
  price_cents: number | null;
  member_percent: number | null;
  description: string;
  open_for_signup: boolean;
  archived_at: string | null;
  sort: number;
};

export const TRAINING_COLUMNS =
  "code, name, short_name, kind, pacing, hours, ce_hours, price_cents, member_percent, description, open_for_signup, archived_at, sort";

export const toTraining = (r: Row): Training => ({
  code: r.code,
  name: r.name,
  shortName: r.short_name,
  kind: (["ytt", "ce", "course"].includes(r.kind) ? r.kind : "course") as TrainingKind,
  pacing: (r.pacing === "cohort" ? "cohort" : "self_paced") as Pacing,
  hours: r.hours === null ? null : Number(r.hours),
  ceHours: r.ce_hours === null ? null : Number(r.ce_hours),
  priceCents: r.price_cents,
  memberPercent: r.member_percent,
  description: r.description,
  openForSignup: r.open_for_signup,
  archived: r.archived_at !== null,
  sort: r.sort,
});

/** Every training (archived ones too, so old records keep their names), in order. Cached for one request. */
export const getTrainings = cache(async (): Promise<Training[]> => {
  const supabase = await createServerClient();
  const { data, error } = await supabase.from("trainings").select(TRAINING_COLUMNS).order("sort").order("name");
  if (error) console.error("loading trainings failed", error.message);
  return (data ?? []).map(toTraining);
});

/** A training's name and the hours it takes, by code (empty name and 0 minutes when it isn't found). */
export async function trainingInfo(code: string | null | undefined): Promise<{ name: string; shortName: string; requiredMinutes: number }> {
  const t = code ? (await getTrainings()).find((x) => x.code === code) : undefined;
  return {
    name: t?.name ?? "",
    shortName: t?.shortName ?? "",
    requiredMinutes: requiredMinutes(t),
  };
}
