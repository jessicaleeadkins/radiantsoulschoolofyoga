"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { updateUser } from "@/app/teach/users/actions";
import { card, field, mainButton, secondaryButton } from "@/components/ui";

export type UserRowData = {
  id: string;
  email: string | null;
  full_name: string | null;
  role: string;
  level: string;
  program: string | null;
  cohort_id: string | null;
};
type Cohort = { id: string; name: string; program: string };

const select = `${field} w-full`;

export function UserRow({ user, cohorts, isMe }: { user: UserRowData; cohorts: Cohort[]; isMe: boolean }) {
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
        next.program = "200HR";
        next.cohortId = cohorts.find((c) => c.program === "200HR")?.id ?? "";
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
    <li className={`${card} flex flex-col gap-4`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold text-brand">
          {user.full_name || user.email}
          {isMe && <span className="ml-2 text-sm font-normal text-accent">(you)</span>}
        </p>
        <p className="text-sm text-ink/70">{user.email}</p>
      </div>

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
            <option value="200HR">Radiance (200HR)</option>
            <option value="300HR">Embodiment (300HR)</option>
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
        {!isMe && (
          <Link href={`/teach/users/${user.id}`} className={secondaryButton}>
            View as
          </Link>
        )}
      </div>
    </li>
  );
}
