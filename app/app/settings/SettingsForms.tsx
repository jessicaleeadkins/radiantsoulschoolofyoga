"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { changeEmail, saveGoals, saveName, saveNotificationSettings, savePhone, setPassword } from "./actions";
import { formatPhone } from "@/lib/phone";
import { field, secondaryButton } from "@/components/ui";

type Message = { ok: boolean; text: string } | null;

function Note({ message }: { message: Message }) {
  if (!message) return null;
  return (
    <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
      {message.text}
    </p>
  );
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium text-brand">{label}</span>
      {children}
      {hint && <span className="text-sm text-ink/70">{hint}</span>}
    </label>
  );
}

export function NameForm({ name }: { name: string }) {
  const router = useRouter();
  const [value, setValue] = useState(name);
  const [message, setMessage] = useState<Message>(null);
  const [pending, start] = useTransition();
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await saveName(value);
      setMessage(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2">
      <Field label="Your name">
        <input value={value} onChange={(e) => setValue(e.target.value)} autoComplete="name" maxLength={120} className={field} />
      </Field>
      <Note message={message} />
      <button type="submit" disabled={pending || value.trim() === name} className={`${secondaryButton} self-start`}>
        {pending ? "Saving…" : "Save name"}
      </button>
    </form>
  );
}

export function PhoneForm({ phone }: { phone: string | null }) {
  const router = useRouter();
  const saved = formatPhone(phone);
  const [value, setValue] = useState(saved);
  const [message, setMessage] = useState<Message>(null);
  const [pending, start] = useTransition();
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await savePhone(value);
      setMessage(r.ok ? { ok: true, text: value.trim() ? "Saved." : "Removed." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2">
      <Field label="Phone (optional)" hint="Only the school's teachers see it.">
        <input value={value} onChange={(e) => setValue(e.target.value)} type="tel" autoComplete="tel" inputMode="tel" className={field} />
      </Field>
      <Note message={message} />
      <button type="submit" disabled={pending || value.trim() === saved} className={`${secondaryButton} self-start`}>
        {pending ? "Saving…" : "Save phone"}
      </button>
    </form>
  );
}

export function EmailForm({ email, pendingEmail }: { email: string; pendingEmail: string | null }) {
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<Message>(null);
  const [pending, start] = useTransition();
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await changeEmail(value);
      setMessage(
        r.ok
          ? { ok: true, text: `We sent a confirmation link to ${value.trim().toLowerCase()}. Your email changes once you open it. You may also get a note at ${email} to confirm.` }
          : { ok: false, text: r.error },
      );
      if (r.ok) setValue("");
    });
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2 border-t border-sand-light pt-4">
      <p>
        <span className="block text-sm font-medium text-brand">Email</span>
        {email}
      </p>
      {pendingEmail && <p className="text-sm text-accent">Waiting for you to confirm {pendingEmail}.</p>}
      <Field label="New email">
        <input type="email" inputMode="email" autoComplete="email" value={value} onChange={(e) => setValue(e.target.value)} className={field} />
      </Field>
      <Note message={message} />
      <button type="submit" disabled={pending || !value.trim()} className={`${secondaryButton} self-start`}>
        {pending ? "Sending…" : "Change email"}
      </button>
    </form>
  );
}

export function PasswordForm() {
  const [password, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState<Message>(null);
  const [pending, start] = useTransition();
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await setPassword(password, confirm);
      setMessage(r.ok ? { ok: true, text: "Password saved. Next time, choose “Sign in with a password instead”." } : { ok: false, text: r.error });
      if (r.ok) {
        setPw("");
        setConfirm("");
      }
    });
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <Field label="New password" hint="At least 8 characters.">
        <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPw(e.target.value)} className={field} />
      </Field>
      <Field label="Type it again">
        <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={field} />
      </Field>
      <Note message={message} />
      <button type="submit" disabled={pending || !password} className={`${secondaryButton} self-start`}>
        {pending ? "Saving…" : "Save password"}
      </button>
    </form>
  );
}

type Prefs = { training: boolean; library: boolean; community: boolean; emailMode: string };


export function NotificationForm({ initial, isStudent }: { initial: Prefs; isStudent: boolean }) {
  const router = useRouter();
  const [prefs, setPrefs] = useState<Prefs>(initial);
  const [message, setMessage] = useState<Message>(null);
  const [pending, start] = useTransition();
  const topics = [
    ...(isStudent ? [{ key: "training" as const, label: "Training", hint: "A module opens, or your teacher returns your work" }] : []),
    { key: "library" as const, label: "Classes and Video library", hint: "New videos in the Video library, and live classes starting soon" },
    { key: "community" as const, label: "Community", hint: "Announcements, and replies to your posts" },
  ];
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await saveNotificationSettings(prefs);
      setMessage(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm text-ink/70">Notify me in the bell about:</legend>
        {topics.map((t) => (
          <label key={t.key} className="flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border border-sand bg-white p-3 has-[:checked]:border-brand">
            <input
              type="checkbox"
              checked={prefs[t.key]}
              onChange={(e) => setPrefs({ ...prefs, [t.key]: e.target.checked })}
              className="mt-1 h-5 w-5 shrink-0 accent-brand"
            />
            <span>
              <span className="block font-medium">{t.label}</span>
              <span className="text-sm text-ink/70">{t.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <Note message={message} />
      <button type="submit" disabled={pending} className={`${secondaryButton} self-start`}>
        {pending ? "Saving…" : "Save notifications"}
      </button>
    </form>
  );
}

/** Weekly goals: the rings on the streak cards fill toward them. */
export function GoalsForm({ practice, study, showStudy }: { practice: number | null; study: number | null; showStudy: boolean }) {
  const router = useRouter();
  const [p, setP] = useState(practice ? String(practice) : "");
  const [s, setS] = useState(study ? String(study) : "");
  const [message, setMessage] = useState<Message>(null);
  const [pending, start] = useTransition();
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    start(async () => {
      const r = await saveGoals({ practice: p, study: showStudy ? s : (study ?? null) });
      setMessage(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <Field label="Classes a week" hint="Live or on demand.">
        <select value={p} onChange={(e) => setP(e.target.value)} className={field}>
          <option value="">No goal</option>
          {Array.from({ length: 7 }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? "class" : "classes"}
            </option>
          ))}
        </select>
      </Field>
      {showStudy && (
        <Field label="Study days a week" hint="Lessons, quizzes, assignments, hours, Coach and readings.">
          <select value={s} onChange={(e) => setS(e.target.value)} className={field}>
            <option value="">No goal</option>
            {Array.from({ length: 7 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? "day" : "days"}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Note message={message} />
      <button type="submit" disabled={pending} className={`${secondaryButton} self-start`}>
        {pending ? "Saving…" : "Save goals"}
      </button>
    </form>
  );
}
