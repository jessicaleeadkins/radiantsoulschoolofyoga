"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { deleteScenario, draftAssists, saveScenario, setScenarioApproved } from "@/app/teach/coach/assists/actions";
import { DIRECTIONS, REGIONS, type Direction, type Region } from "@/lib/assists";
import { POSES } from "@/lib/coach";
import { matchPose } from "@/lib/poses";
import { BodyMap } from "@/components/BodyMap";
import { card, field, mainButton, secondaryButton } from "@/components/ui";

export type ScenarioRow = {
  id: string;
  pose: string;
  title: string;
  situation: string;
  should_touch: boolean;
  regions: string[];
  directions: Record<string, string>;
  key_cue: string | null;
  alternative: string | null;
  why: string | null;
  contraindications: string | null;
  status: string;
  drafted_by_ai: boolean;
};

function Message({ m }: { m: { ok: boolean; text: string } | null }) {
  if (!m) return null;
  return (
    <p role={m.ok ? "status" : "alert"} className={m.ok ? "text-teal" : "text-red-800"}>
      {m.text}
    </p>
  );
}

/** The AI drafts a few scenarios for a pose; they wait for a teacher's check. */
export function DraftForm() {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    startTransition(async () => {
      const r = await draftAssists(String(d.get("pose")), Number(d.get("count")), d.get("noTouch") === "on", String(d.get("note") ?? ""));
      setMessage(r.ok ? { ok: true, text: `${r.count} drafts added below. Check each one, then approve it.` } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }
  return (
    <form onSubmit={onSubmit} className={`${card} flex flex-col gap-4`}>
      <h2 className="font-medium text-brand">Draft scenarios with the coach</h2>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Pose</span>
          <select name="pose" required defaultValue="" className={field}>
            <option value="" disabled>
              Choose a pose
            </option>
            {POSES.filter((p) => !/aerial/i.test(p)).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">How many</span>
          <select name="count" defaultValue="3" className={field}>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="noTouch" defaultChecked className="h-5 w-5 accent-brand" />
        Include a case where touch isn&rsquo;t right
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Anything to focus on (optional)</span>
        <input name="note" maxLength={500} placeholder="Grounding the back heel; students new to assists" className={field} />
      </label>
      <Message m={message} />
      <button type="submit" disabled={pending} className={`${mainButton} self-start`}>
        {pending ? "Drafting… this takes a moment" : "Draft scenarios"}
      </button>
    </form>
  );
}

/** Write or edit a scenario and its answer. */
export function ScenarioForm({ s, onDone }: { s?: ScenarioRow; onDone?: () => void }) {
  const router = useRouter();
  const [pose, setPose] = useState(s?.pose ?? "");
  const [touch, setTouch] = useState(s?.should_touch ?? true);
  const [hands, setHands] = useState<Partial<Record<Region, Direction>>>(
    Object.fromEntries((s?.regions ?? []).map((r) => [r, (s?.directions[r] as Direction) ?? "steady"])),
  );
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const poseKey = pose ? matchPose(pose, POSES) : null;
  const toggle = (r: string) =>
    setHands((h) => {
      const next = { ...h };
      if (next[r as Region]) delete next[r as Region];
      else next[r as Region] = "steady";
      return next;
    });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    startTransition(async () => {
      const r = await saveScenario(s?.id ?? null, { ...d, pose, should_touch: touch, hands });
      setMessage(r.ok ? { ok: true, text: s ? "Saved." : "Added as a draft." } : { ok: false, text: r.error });
      if (r.ok) {
        router.refresh();
        onDone?.();
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Pose</span>
        <select value={pose} onChange={(e) => setPose(e.target.value)} required className={field}>
          <option value="" disabled>
            Choose a pose
          </option>
          {POSES.filter((p) => !/aerial/i.test(p)).map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Title</span>
        <input name="title" required maxLength={160} defaultValue={s?.title} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">What the trainee reads</span>
        <textarea name="situation" required rows={3} maxLength={1500} defaultValue={s?.situation} className={`${field} py-3`} />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-medium text-brand">The right call</legend>
        <label className="flex min-h-11 items-center gap-3">
          <input type="radio" checked={touch} onChange={() => setTouch(true)} className="h-5 w-5 accent-brand" />
          A hands-on assist, with consent
        </label>
        <label className="flex min-h-11 items-center gap-3">
          <input type="radio" checked={!touch} onChange={() => setTouch(false)} className="h-5 w-5 accent-brand" />
          No touch: a verbal cue or prop instead
        </label>
      </fieldset>
      {touch && (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 font-medium text-brand">Where the hands go</legend>
          <div className="flex flex-col gap-4 md:flex-row md:items-start">
            {poseKey && (
              <div className="rounded-2xl bg-white p-2 ring-1 ring-sand-light">
                <BodyMap poseKey={poseKey} chosen={Object.keys(hands)} onToggle={toggle} width={260} />
              </div>
            )}
            <ul className="flex flex-1 flex-col gap-1">
              {REGIONS.map((r) => {
                const on = Boolean(hands[r.key]);
                return (
                  <li key={r.key} className={`flex flex-wrap items-center gap-2 rounded-xl px-2 py-1 ${on ? "bg-accent/10" : ""}`}>
                    <label className="flex min-h-11 flex-1 items-center gap-3">
                      <input type="checkbox" checked={on} onChange={() => toggle(r.key)} className="h-5 w-5 accent-brand" />
                      {r.label}
                    </label>
                    {on && (
                      <select
                        value={hands[r.key]}
                        onChange={(e) => setHands((h) => ({ ...h, [r.key]: e.target.value as Direction }))}
                        aria-label={`Which way at the ${r.label.toLowerCase()}`}
                        className={`${field} min-h-11 w-auto py-1`}
                      >
                        {DIRECTIONS.map((d) => (
                          <option key={d.key} value={d.key}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </fieldset>
      )}
      {touch && (
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Model cue with the touch</span>
          <textarea name="key_cue" rows={2} maxLength={1000} defaultValue={s?.key_cue ?? ""} className={`${field} py-3`} />
        </label>
      )}
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">{touch ? "No-touch option (optional)" : "What to offer instead"}</span>
        <textarea name="alternative" rows={2} maxLength={1000} required={!touch} defaultValue={s?.alternative ?? ""} className={`${field} py-3`} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Why (shown after they answer)</span>
        <textarea name="why" rows={2} maxLength={2000} defaultValue={s?.why ?? ""} className={`${field} py-3`} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">When not to give this assist</span>
        <input name="contraindications" maxLength={1000} defaultValue={s?.contraindications ?? ""} className={field} />
      </label>
      <Message m={message} />
      <button type="submit" disabled={pending} className={`${mainButton} self-start`}>
        {pending ? "Saving…" : s ? "Save changes" : "Add as a draft"}
      </button>
    </form>
  );
}

/** Approve, take back to draft, edit or delete. */
export function ScenarioActions({ s }: { s: ScenarioRow }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error ?? "Please try again.");
      router.refresh();
    });
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {s.status === "draft" ? (
          <button type="button" disabled={pending} className={mainButton} onClick={() => run(() => setScenarioApproved(s.id, true))}>
            Approve
          </button>
        ) : (
          <button type="button" disabled={pending} className={secondaryButton} onClick={() => run(() => setScenarioApproved(s.id, false))}>
            Back to draft
          </button>
        )}
        <button type="button" className={secondaryButton} onClick={() => setEditing((e) => !e)} aria-expanded={editing}>
          {editing ? "Close" : "Edit"}
        </button>
        {confirmDelete ? (
          <>
            <button type="button" disabled={pending} className={`${secondaryButton} border-red-800 text-red-800`} onClick={() => run(() => deleteScenario(s.id))}>
              Yes, delete
            </button>
            <button type="button" className={secondaryButton} onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
          </>
        ) : (
          <button type="button" className={`${secondaryButton} border-red-800 text-red-800`} onClick={() => setConfirmDelete(true)}>
            Delete
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      {editing && <ScenarioForm s={s} onDone={() => setEditing(false)} />}
    </div>
  );
}
