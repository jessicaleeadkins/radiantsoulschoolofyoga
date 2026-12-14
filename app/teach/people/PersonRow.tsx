"use client";

import { useState } from "react";
import type { EnrollResult } from "@/lib/enroll";

type Program = "200HR" | "300HR";
type Props = {
  person: { id: string; label: string; status: string; program: Program | null; cohortId: string | null };
  cohorts: { id: string; program: Program; name: string }[];
  action: (userId: string, program: Program, cohortId: string) => Promise<EnrollResult>;
};

export default function PersonRow({ person, cohorts, action }: Props) {
  const [program, setProgram] = useState<Program | "">(person.program ?? "");
  const [cohortId, setCohortId] = useState(person.cohortId ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const programCohorts = cohorts.filter((c) => c.program === program);

  async function save() {
    if (!program) {
      setMessage({ ok: false, text: "Pick the 200HR or 300HR." });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const result = await action(person.id, program, cohortId);
      setMessage(result.ok ? { ok: true, text: `Enrolled in the ${program}.` } : { ok: false, text: result.error ?? "Something went wrong." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-stone-200 p-4">
      <div>
        <p className="font-semibold break-all">{person.label}</p>
        <p className="text-stone-600">{person.status}</p>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-base font-medium">Program</span>
          <select
            className="field"
            value={program}
            onChange={(e) => {
              setProgram(e.target.value as Program | "");
              setCohortId("");
            }}
          >
            <option value="">Choose…</option>
            <option value="200HR">200HR (Radiance)</option>
            <option value="300HR">300HR (Embodiment)</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-base font-medium">Cohort</span>
          <select className="field" value={cohortId} onChange={(e) => setCohortId(e.target.value)} disabled={!program}>
            <option value="">Choose…</option>
            {programCohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-green-800" : "text-red-700"}>
          {message.text}
        </p>
      )}
      <button type="button" className="btn-secondary self-start" disabled={busy} onClick={save}>
        Save
      </button>
    </li>
  );
}
