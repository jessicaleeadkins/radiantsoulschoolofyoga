"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { addTraining, deleteTraining, moveTraining, setTrainingArchived, updateTraining } from "./actions";
import { card, field, mainButton, secondaryButton } from "@/components/ui";
import { ceHoursLabel, hasTuitionSettings, KIND_LABEL, PACING_LABEL, type Training } from "@/lib/trainings";
import { dollars } from "@/lib/stripe-form";

type Result = { ok: true } | { ok: false; error: string };
type Message = { ok: boolean; text: string } | null;

const formValues = (form: HTMLFormElement) => {
  const d = Object.fromEntries(new FormData(form)) as Record<string, unknown>;
  d.openForSignup = new FormData(form).get("openForSignup") === "on";
  return d;
};

const dollarsTyped = (c: number | null) => (c === null ? "" : (c / 100).toFixed(c % 100 === 0 ? 0 : 2));

/** One line about a training: kind, pacing, hours, CE hours, price, sign-up. */
function summary(t: Training): string {
  const parts = [KIND_LABEL[t.kind], PACING_LABEL[t.pacing]];
  if (t.hours) parts.push(`${t.hours} hours`);
  if (t.ceHours) parts.push(ceHoursLabel(t.ceHours));
  if (hasTuitionSettings(t.code)) parts.push("tuition on the Payments page");
  else if (t.priceCents !== null) parts.push(t.priceCents === 0 ? "free" : dollars(t.priceCents));
  if (!hasTuitionSettings(t.code) && t.memberPercent) parts.push(`members ${t.memberPercent}% off`);
  parts.push(t.archived ? "archived" : t.openForSignup ? "open for sign-up" : "not open for sign-up");
  return parts.join(" · ");
}

/** The list of trainings, with an add form and inline editing for admins. */
export function TrainingsManager({ trainings, canEdit }: { trainings: Training[]; canEdit: boolean }) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [pending, start] = useTransition();
  const [formKey, setFormKey] = useState(0);
  const active = trainings.filter((t) => !t.archived);
  const archived = trainings.filter((t) => t.archived);

  function onAdd(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = formValues(e.currentTarget);
    start(async () => {
      const r = await addTraining(values);
      setMessage(
        r.ok
          ? {
              ok: true,
              text: "Training added. Build its modules in Curriculum.",
            }
          : { ok: false, text: r.error },
      );
      if (r.ok) {
        setFormKey((k) => k + 1);
        setAdding(false);
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className={`${card} divide-y divide-sand-light py-1`}>
        {active.map((t, i) => (
          <TrainingRow key={t.code} t={t} first={i === 0} last={i === active.length - 1} canEdit={canEdit} />
        ))}
      </ul>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
      {canEdit &&
        (adding ? (
          <form key={formKey} onSubmit={onAdd} className={`${card} flex flex-col gap-3`}>
            <h2 className="font-medium text-brand">Add a training</h2>
            <TrainingFields />
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={pending} className={mainButton}>
                {pending ? "Adding…" : "Add training"}
              </button>
              <button type="button" onClick={() => setAdding(false)} className={secondaryButton}>
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className={`${mainButton} self-start`}>
            Add a training
          </button>
        ))}
      {archived.length > 0 && (
        <section className="flex flex-col gap-2" aria-label="Archived trainings">
          <h2 className="font-medium text-ink">Archived</h2>
          <ul className={`${card} divide-y divide-sand-light py-1`}>
            {archived.map((t) => (
              <TrainingRow key={t.code} t={t} first last canEdit={canEdit} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function TrainingFields({ t }: { t?: Training }) {
  const tuition = t ? hasTuitionSettings(t.code) : false;
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Name</span>
          <input name="name" required maxLength={80} defaultValue={t?.name} placeholder="Trauma-Informed Yoga CE Course" className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Short name</span>
          <input name="shortName" required maxLength={30} defaultValue={t?.shortName} placeholder="Trauma-informed" className={field} />
          <span className="text-xs text-ink/60">Used in menus and small labels.</span>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Kind</span>
          <select name="kind" defaultValue={t?.kind ?? "ce"} className={field}>
            {(Object.keys(KIND_LABEL) as Training["kind"][]).map((k) => (
              <option key={k} value={k}>
                {KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Pacing</span>
          <select name="pacing" defaultValue={t?.pacing ?? "self_paced"} className={field}>
            <option value="self_paced">Self-paced: every module open from the start</option>
            <option value="cohort">With a group: modules open on the group&rsquo;s dates</option>
          </select>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Hours to finish (optional)</span>
          <input name="hours" type="number" min={0.5} max={1000} step={0.5} defaultValue={t?.hours ?? ""} className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">CE hours (optional)</span>
          <input name="ceHours" type="number" min={0.5} max={1000} step={0.5} defaultValue={t?.ceHours ?? ""} className={field} />
          <span className="text-xs text-ink/60">Continuing-education hours a graduate earns.</span>
        </label>
      </div>
      {tuition ? (
        <p className="text-sm text-ink/70">
          This training&rsquo;s tuition, payment plans and discounts are on the{" "}
          <Link href="/teach/payments" className="text-brand underline underline-offset-4">
            Payments page
          </Link>
          .
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-brand">Price in dollars (optional)</span>
            <input name="price" inputMode="decimal" defaultValue={dollarsTyped(t?.priceCents ?? null)} placeholder="250" className={field} />
            <span className="text-xs text-ink/60">Paid in full at sign-up. Type 0 for free.</span>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-brand">Members&rsquo; discount, % (optional)</span>
            <input name="memberPercent" type="number" min={1} max={100} step={1} defaultValue={t?.memberPercent ?? ""} className={field} />
            <span className="text-xs text-ink/60">Off the price for anyone with a membership.</span>
          </label>
        </div>
      )}
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">Description (optional)</span>
        <textarea name="description" rows={3} maxLength={2000} defaultValue={t?.description} className={`${field} py-3`} />
      </label>
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" name="openForSignup" defaultChecked={t?.openForSignup ?? false} className="h-5 w-5 accent-brand" />
        <span>Open for sign-up</span>
      </label>
    </>
  );
}

function TrainingRow({ t, first, last, canEdit }: { t: Training; first: boolean; last: boolean; canEdit: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<Result>, done?: string) =>
    start(async () => {
      const res = await fn();
      setMessage(res.ok ? (done ? { ok: true, text: done } : null) : { ok: false, text: res.error });
      if (res.ok) router.refresh();
    });
  const tuition = hasTuitionSettings(t.code);

  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {canEdit ? (
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="min-w-0 text-left">
            <span className="block font-medium text-brand">{t.name}</span>
            <span className="text-sm text-ink/60">{summary(t)}</span>
          </button>
        ) : (
          <span className="min-w-0">
            <span className="block font-medium text-brand">{t.name}</span>
            <span className="text-sm text-ink/60">{summary(t)}</span>
          </span>
        )}
        <span className="flex flex-wrap gap-2">
          {!t.archived && (
            <Link href={`/teach/content?program=${t.code}`} className={secondaryButton}>
              Modules
            </Link>
          )}
          {canEdit && !t.archived && (
            <>
              <button
                type="button"
                disabled={first || pending}
                onClick={() => run(() => moveTraining(t.code, "up"))}
                aria-label={`Move ${t.name} up`}
                className={secondaryButton}
              >
                ↑
              </button>
              <button
                type="button"
                disabled={last || pending}
                onClick={() => run(() => moveTraining(t.code, "down"))}
                aria-label={`Move ${t.name} down`}
                className={secondaryButton}
              >
                ↓
              </button>
            </>
          )}
          {canEdit && t.archived && (
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => setTrainingArchived(t.code, false), "Brought back.")}
              className={secondaryButton}
            >
              Bring back
            </button>
          )}
        </span>
      </div>
      {open && canEdit && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const values = formValues(e.currentTarget);
            run(() => updateTraining(t.code, values), "Saved.");
          }}
          className="flex flex-col gap-3"
        >
          <TrainingFields t={t} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={pending} className={mainButton}>
              {pending ? "Saving…" : "Save"}
            </button>
            {!tuition && !t.archived && (
              <button type="button" disabled={pending} onClick={() => run(() => setTrainingArchived(t.code, true))} className={secondaryButton}>
                Archive
              </button>
            )}
            {!tuition &&
              (confirming ? (
                <>
                  <button type="button" disabled={pending} onClick={() => run(() => deleteTraining(t.code))} className={secondaryButton}>
                    Yes, delete it
                  </button>
                  <button type="button" onClick={() => setConfirming(false)} className={secondaryButton}>
                    Keep it
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setConfirming(true)} className={secondaryButton}>
                  Delete
                </button>
              ))}
          </div>
          {!tuition && <p className="text-xs text-ink/60">Archive keeps everything; delete is only for a training nothing uses yet.</p>}
        </form>
      )}
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
    </li>
  );
}
