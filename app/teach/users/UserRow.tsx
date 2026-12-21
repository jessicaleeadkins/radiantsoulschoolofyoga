"use client";

import { useState, useTransition } from "react";
import { sendPasswordResetFor, setAccountActive, setTemporaryPassword, updateUser } from "@/app/teach/users/actions";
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
  disabled_at?: string | null;
};
type Cohort = { id: string; name: string; program: string };

const select = `${field} w-full`;

/** A person's details: name, role, account level, program and cohort. */
export function UserRow({ user, cohorts, trainings }: { user: UserRowData; cohorts: Cohort[]; trainings: { code: string; name: string }[] }) {
  const [form, setForm] = useState({
    fullName: user.full_name ?? "",
    role: user.role,
    level: user.level,
    program: user.program ?? "",
    cohortId: user.cohort_id ?? "",
  });
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const value = e.target.value;
    setStatus(null);
    setForm((f) => {
      const next = { ...f, [key]: value };
      if (key === "program") next.cohortId = cohorts.find((c) => c.program === value)?.id ?? "";
      if (key === "level" && (value === "trainee" || value === "alumni") && !next.program) {
        next.program = trainings[0]?.code ?? "";
        next.cohortId = cohorts.find((c) => c.program === next.program)?.id ?? "";
      }
      return next;
    });
  };

  function save() {
    startTransition(async () => {
      const result = await updateUser(user.id, form);
      setStatus(result.ok ? { ok: true, text: "Saved." } : { ok: false, text: result.error });
    });
  }

  const id = (name: string) => `${user.id}-${name}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1" htmlFor={id("name")}>
          <span className="text-sm font-medium">Name</span>
          <input id={id("name")} value={form.fullName} onChange={set("fullName")} className={select} />
        </label>
        <label className="flex flex-col gap-1" htmlFor={id("role")}>
          <span className="text-sm font-medium">Role</span>
          <select id={id("role")} value={form.role} onChange={set("role")} className={select}>
            <option value="student">Student</option>
            <option value="teacher">Teacher</option>
            <option value="admin">Admin</option>
          </select>
        </label>
        <label className="flex flex-col gap-1" htmlFor={id("level")}>
          <span className="text-sm font-medium">Account level</span>
          <select id={id("level")} value={form.level} onChange={set("level")} className={select}>
            <option value="free">Free</option>
            <option value="member">Member</option>
            <option value="trainee">Trainee</option>
            <option value="alumni">Alumni</option>
          </select>
        </label>
        <label className="flex flex-col gap-1" htmlFor={id("program")}>
          <span className="text-sm font-medium">Program</span>
          <select id={id("program")} value={form.program} onChange={set("program")} className={select}>
            <option value="">None</option>
            {trainings.map((t) => (
              <option key={t.code} value={t.code}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        {form.program && (
          <label className="flex flex-col gap-1 sm:col-span-2" htmlFor={id("cohort")}>
            <span className="text-sm font-medium">Cohort</span>
            <select id={id("cohort")} value={form.cohortId} onChange={set("cohortId")} className={select}>
              <option value="">None</option>
              {cohorts
                .filter((c) => c.program === form.program)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
        )}
      </div>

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
