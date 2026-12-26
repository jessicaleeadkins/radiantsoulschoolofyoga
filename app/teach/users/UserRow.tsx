"use client";

import { useState, useTransition } from "react";
import { removeEnrolment, saveEnrolment, sendPasswordResetFor, setAccountActive, setTemporaryPassword, updateUser } from "@/app/teach/users/actions";
import { useRouter } from "next/navigation";
import { field, mainButton, secondaryButton } from "@/components/ui";

export type UserRowData = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: string;
  level: string;
  program: string | null;
  cohort_id: string | null;
  membership_comp?: boolean;
  disabled_at?: string | null;
};
type Cohort = { id: string; name: string; program: string };
export type EnrolmentRow = { training_code: string; status: string; cohort_id: string | null; graduated_on: string | null };

const select = `${field} w-full`;

/** A person's name, role (Member or Student follow from their trainings; or Teacher or Admin) and free membership. */
export function UserRow({ user, paidMembership }: { user: UserRowData; paidMembership: boolean }) {
  const [form, setForm] = useState({
    fullName: user.full_name ?? "",
    role: user.role === "teacher" || user.role === "admin" ? user.role : "person",
    membershipComp: Boolean(user.membership_comp),
  });
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function save() {
    startTransition(async () => {
      const result = await updateUser(user.id, form);
      setStatus(result.ok ? { ok: true, text: "Saved." } : { ok: false, text: result.error });
      if (result.ok) router.refresh();
    });
  }

  const id = (name: string) => `${user.id}-${name}`;
  const staff = form.role !== "person";

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1" htmlFor={id("name")}>
          <span className="text-sm font-medium">Name</span>
          <input
            id={id("name")}
            value={form.fullName}
            onChange={(e) => {
              setStatus(null);
              setForm((f) => ({ ...f, fullName: e.target.value }));
            }}
            className={select}
          />
        </label>
        <label className="flex flex-col gap-1" htmlFor={id("role")}>
          <span className="text-sm font-medium">Role</span>
          <select
            id={id("role")}
            value={form.role}
            onChange={(e) => {
              setStatus(null);
              setForm((f) => ({ ...f, role: e.target.value }));
            }}
            className={select}
          >
            <option value="person">{user.role === "student" ? "Student (has a training)" : "Member (no training)"}</option>
            <option value="teacher">Teacher</option>
            <option value="admin">Admin</option>
          </select>
          {!staff && <span className="text-xs text-ink/60">Becomes a Student when you add a training below, and a Member again with none.</span>}
        </label>
      </div>
      {!staff && (
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={form.membershipComp}
            onChange={(e) => {
              setStatus(null);
              setForm((f) => ({ ...f, membershipComp: e.target.checked }));
            }}
            className="h-5 w-5 accent-brand"
          />
          <span>
            Give them the membership free{paidMembership ? " (they also pay for it)" : ""}
            <span className="block text-xs text-ink/60">Free live classes and the full video library, with no card.</span>
          </span>
        </label>
      )}

      {status && (
        <p role={status.ok ? "status" : "alert"} className={status.ok ? "text-teal" : "text-red-800"}>
          {status.text}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={pending} onClick={save} className={mainButton}>
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}

/** The trainings a person is in, or graduated from: each with its own status and group. */
export function TrainingsList({
  userId,
  enrolments,
  trainings,
  cohorts,
}: {
  userId: string;
  enrolments: EnrolmentRow[];
  trainings: { code: string; name: string; archived: boolean }[];
  cohorts: Cohort[];
}) {
  const router = useRouter();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const [adding, setAdding] = useState({ training: "", status: "active", cohortId: "" });
  const nameOf = (code: string) => trainings.find((t) => t.code === code)?.name ?? code;
  const open = trainings.filter((t) => !t.archived && !enrolments.some((e) => e.training_code === t.code));

  function run(fn: () => Promise<{ ok: true } | { ok: false; error: string }>, done: string) {
    setMessage(null);
    start(async () => {
      const r = await fn();
      setMessage(r.ok ? { ok: true, text: done } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {enrolments.length === 0 ? (
        <p className="text-sm text-ink/70">No trainings. As a Member, they never see Training.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-sand-light">
          {enrolments.map((e) => (
            <li key={e.training_code} className="flex flex-wrap items-end gap-3 py-3">
              <span className="min-w-40 flex-1 font-medium text-brand">{nameOf(e.training_code)}</span>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium">Status</span>
                <select
                  defaultValue={e.status}
                  disabled={pending}
                  onChange={(ev) => run(() => saveEnrolment(userId, { training: e.training_code, status: ev.target.value, cohortId: e.cohort_id ?? "" }), "Saved.")}
                  className={field}
                >
                  <option value="active">In training</option>
                  <option value="graduated">Graduated</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium">Group</span>
                <select
                  defaultValue={e.cohort_id ?? ""}
                  disabled={pending}
                  onChange={(ev) => run(() => saveEnrolment(userId, { training: e.training_code, status: e.status, cohortId: ev.target.value }), "Saved.")}
                  className={field}
                >
                  <option value="">None</option>
                  {cohorts
                    .filter((c) => c.program === e.training_code)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
              <button type="button" disabled={pending} onClick={() => run(() => removeEnrolment(userId, e.training_code), "Taken out of the training.")} className={secondaryButton}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {open.length > 0 && (
        <div className="flex flex-wrap items-end gap-3 rounded-xl bg-sand-light p-3">
          <label className="flex min-w-40 flex-1 flex-col gap-1">
            <span className="text-xs font-medium">Add a training</span>
            <select
              value={adding.training}
              onChange={(ev) => setAdding({ training: ev.target.value, status: "active", cohortId: cohorts.find((c) => c.program === ev.target.value)?.id ?? "" })}
              className={field}
            >
              <option value="">Pick a training</option>
              {open.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          {adding.training && (
            <>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium">Status</span>
                <select value={adding.status} onChange={(ev) => setAdding((a) => ({ ...a, status: ev.target.value }))} className={field}>
                  <option value="active">In training</option>
                  <option value="graduated">Graduated</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium">Group</span>
                <select value={adding.cohortId} onChange={(ev) => setAdding((a) => ({ ...a, cohortId: ev.target.value }))} className={field}>
                  <option value="">None</option>
                  {cohorts
                    .filter((c) => c.program === adding.training)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  run(async () => {
                    const r = await saveEnrolment(userId, adding);
                    if (r.ok) setAdding({ training: "", status: "active", cohortId: "" });
                    return r;
                  }, "Added.")
                }
                className={mainButton}
              >
                Add
              </button>
            </>
          )}
        </div>
      )}
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
    </div>
  );
}

/** Password resets and turning the account off or on. */
export function AccountControls({ user, isMe }: { user: UserRowData; isMe: boolean }) {
  const router = useRouter();
  const [temp, setTemp] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const off = Boolean(user.disabled_at);
  const name = user.full_name || user.email || "this person";

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, done: string, refresh = false) {
    setMessage(null);
    start(async () => {
      const r = await action();
      setMessage(r.ok ? { ok: true, text: done } : { ok: false, text: r.error });
      if (r.ok && refresh) router.refresh();
    });
  }

  return (
    <div>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => sendPasswordResetFor(user.id), `A link to choose a new password is on its way to ${user.email}.`)}
            className={`${secondaryButton} self-start`}
          >
            Email a password reset link
          </button>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${user.id}-temp`} className="text-sm font-medium text-brand">
            Or set a temporary password
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id={`${user.id}-temp`}
              type="text"
              autoComplete="off"
              value={temp}
              onChange={(e) => setTemp(e.target.value)}
              className={`${field} flex-1`}
            />
            <button
              type="button"
              disabled={pending || temp.length === 0}
              onClick={() =>
                run(async () => {
                  const r = await setTemporaryPassword(user.id, temp);
                  if (r.ok) setTemp("");
                  return r;
                }, "Temporary password set. Share it with them privately; they can change it in Settings.")
              }
              className={secondaryButton}
            >
              Set password
            </button>
          </div>
          <span className="text-sm text-ink/70">At least 8 characters.</span>
        </div>
        {!isMe &&
          (off ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => setAccountActive(user.id, true), "Turned back on.", true)}
              className={`${secondaryButton} self-start`}
            >
              Turn access back on
            </button>
          ) : confirming ? (
            <div role="group" aria-label={`Turn off ${name}?`} className="flex flex-wrap items-center gap-2 rounded-xl bg-sand-light p-3">
              <span className="flex-1 text-sm">Turn off {name}? They lose all access right away. Their work is kept, and you can turn them back on.</span>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setConfirming(false);
                  run(() => setAccountActive(user.id, false), "Turned off.", true);
                }}
                className={`${secondaryButton} border-red-800 text-red-800`}
              >
                Yes, turn off
              </button>
              <button type="button" onClick={() => setConfirming(false)} className={secondaryButton}>
                Keep access
              </button>
            </div>
          ) : (
            <button type="button" disabled={pending} onClick={() => setConfirming(true)} className={`${secondaryButton} self-start`}>
              Turn off access
            </button>
          ))}
        {message && (
          <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-sm text-teal" : "text-sm text-red-800"}>
            {message.text}
          </p>
        )}
      </div>
    </div>
  );
}
