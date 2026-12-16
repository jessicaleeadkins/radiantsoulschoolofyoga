// The Reading library: what each kind of reading is called, and the order they show in.

export const READING_KINDS = [
  { value: "manual", label: "Student manual" },
  { value: "required", label: "Required reading" },
  { value: "recommended", label: "Recommended reading" },
] as const;
export type ReadingKind = (typeof READING_KINDS)[number]["value"];

export const PROGRAM_SHORT: Record<string, string> = { "200HR": "200-hour", "300HR": "300-hour" };

export type Reading = {
  id: string;
  title: string;
  author: string | null;
  url: string | null;
  kind: string;
  programs: string[];
  module_id: string | null;
  note: string | null;
  sort: number;
};

/** Readings grouped by kind (manual first), each group in its set order, then by title. Empty groups left out. */
export function groupReadings<T extends Reading>(rows: T[]): { kind: ReadingKind; label: string; items: T[] }[] {
  return READING_KINDS.map((k) => ({
    kind: k.value,
    label: k.label,
    items: rows.filter((r) => r.kind === k.value).sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title)),
  })).filter((g) => g.items.length > 0);
}

/** A web link people can open, or null: only http and https. */
export function safeLink(raw: string): string | null {
  const url = raw.trim();
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
