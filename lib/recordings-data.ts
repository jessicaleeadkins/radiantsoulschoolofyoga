import type { Recording } from "@/lib/recordings";

type Row = {
  id: string;
  program: "200HR" | "300HR";
  module_id: string | null;
  title: string;
  description: string;
  url: string;
  minutes: number;
  category_id: string | null;
  recorded_on: string | null;
  sort: number;
  published: boolean;
};

export const RECORDING_COLUMNS = "id, program, module_id, title, description, url, minutes, category_id, recorded_on, sort, published";

export const toRecording = (r: Row): Recording => ({
  id: r.id,
  program: r.program,
  moduleId: r.module_id,
  title: r.title,
  description: r.description,
  url: r.url,
  minutes: r.minutes,
  categoryId: r.category_id,
  recordedOn: r.recorded_on,
  sort: r.sort,
  published: r.published,
});
