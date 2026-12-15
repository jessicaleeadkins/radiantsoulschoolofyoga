// Repeating live classes. Pure calendar math on school-local dates; the time of day stays fixed,
// so a 6 PM class stays at 6 PM Eastern across daylight-saving changes (converted later, per class).

export type Recurrence = {
  freq: "daily" | "weekly" | "monthly";
  interval: number; // every N days, weeks or months
  weekdays: number[]; // weekly: 0 = Sunday … 6 = Saturday
  monthlyBy: "date" | "weekday"; // monthly: same date (the 31st) or same weekday (the 2nd Sunday)
  until: string; // YYYY-MM-DD, inclusive
};

export const MAX_OCCURRENCES = 366;
export const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const day = (iso: string) => new Date(`${iso}T12:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

function nthWeekdayOfMonth(year: number, month: number, weekday: number, nth: number): Date | null {
  const first = new Date(Date.UTC(year, month, 1, 12));
  const offset = (weekday - first.getUTCDay() + 7) % 7;
  const d = new Date(Date.UTC(year, month, 1 + offset + (nth - 1) * 7, 12));
  return d.getUTCMonth() === month ? d : null;
}

/** Every class start ("YYYY-MM-DDTHH:mm", school time) from the first on or after the start until the end date. */
export function occurrences(startLocal: string, rule: Recurrence, max = MAX_OCCURRENCES): string[] {
  const [startDate, time] = startLocal.split("T");
  const start = day(startDate);
  const until = day(rule.until);
  const step = Math.max(1, Math.floor(rule.interval) || 1);
  const out: Date[] = [];
  const push = (d: Date) => {
    if (d >= start && d <= until && out.length < max) out.push(d);
  };

  if (rule.freq === "daily") {
    for (let d = start; d <= until && out.length < max; d = addDays(d, step)) push(d);
  } else if (rule.freq === "weekly") {
    const days = (rule.weekdays.length ? [...new Set(rule.weekdays)] : [start.getUTCDay()]).sort((a, b) => a - b);
    const weekStart = addDays(start, -start.getUTCDay());
    for (let w = weekStart; w <= until && out.length < max; w = addDays(w, 7 * step)) {
      for (const wd of days) push(addDays(w, wd));
    }
  } else {
    const nth = Math.ceil(start.getUTCDate() / 7);
    for (let k = 0; out.length < max; k += step) {
      const y = start.getUTCFullYear() + Math.floor((start.getUTCMonth() + k) / 12);
      const m = (start.getUTCMonth() + k) % 12;
      if (new Date(Date.UTC(y, m, 1, 12)) > until) break;
      if (rule.monthlyBy === "weekday") {
        const d = nthWeekdayOfMonth(y, m, start.getUTCDay(), nth);
        if (d) push(d);
      } else {
        const d = new Date(Date.UTC(y, m, start.getUTCDate(), 12));
        if (d.getUTCMonth() === m) push(d);
      }
    }
  }
  return out.map((d) => `${iso(d)}T${time}`);
}

const ORDINAL = ["", "1st", "2nd", "3rd", "4th", "5th"];

function list(words: string[]) {
  return words.length <= 1 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

/** "Every 2 weeks on Sunday until Jan 31, 2027" */
export function describeRecurrence(startLocal: string, rule: Recurrence): string {
  const start = day(startLocal.split("T")[0]);
  const unit = { daily: "day", weekly: "week", monthly: "month" }[rule.freq];
  const every = rule.interval > 1 ? `Every ${rule.interval} ${unit}s` : `Every ${unit}`;
  let on = "";
  if (rule.freq === "weekly") {
    const days = rule.weekdays.length ? [...rule.weekdays].sort((a, b) => a - b) : [start.getUTCDay()];
    on = ` on ${list(days.map((d) => WEEKDAY_NAMES[d]))}`;
  } else if (rule.freq === "monthly") {
    on =
      rule.monthlyBy === "weekday"
        ? ` on the ${ORDINAL[Math.ceil(start.getUTCDate() / 7)]} ${WEEKDAY_NAMES[start.getUTCDay()]}`
        : ` on the ${start.getUTCDate()}${["th", "st", "nd", "rd"][start.getUTCDate() % 10 > 3 || [11, 12, 13].includes(start.getUTCDate()) ? 0 : start.getUTCDate() % 10]}`;
  }
  const until = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(day(rule.until));
  return `${every}${on} until ${until}`;
}
