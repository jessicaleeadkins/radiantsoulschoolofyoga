"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { createRole, deleteRole, renameRole, setPersonRole, setSectionAccess } from "./actions";
import { APP_SECTIONS, TEACH_SECTIONS } from "@/lib/sections";
import { card, field, mainButton, secondaryButton, sectionTitle } from "@/components/ui";

type Message = { ok: boolean; text: string } | null;

function Note({ message }: { message: Message }) {
  if (!message) return null;
  return (
    <p role={message.ok ? "status" : "alert"} className={`text-sm ${message.ok ? "text-teal" : "text-red-800"}`}>
      {message.text}
    </p>
  );
}

const chip =
  "flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-sand bg-white px-4 text-sm has-[:checked]:border-brand has-[:checked]:bg-sand-light has-[:checked]:text-brand has-[:disabled]:cursor-default has-[:disabled]:opacity-70";

/** One role: its sections as switches that save on tap; custom roles can be renamed or deleted. */
export function RoleCard({
  roleKey,
  name,
  builtIn,
  people,
  sections,
}: {
  roleKey: string;
  name: string;
  builtIn: boolean;
  people: number;
  /** Null for admins, who always see everything. */
  sections: string[] | null;
}) {
  const router = useRouter();
  const [on, setOn] = useState(new Set(sections ?? []));
  const [message, setMessage] = useState<Message>(null);
  const [pending, start] = useTransition();
  const [renaming, setRenaming] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const locked = sections === null;
  const showTeach = roleKey === "teacher" || !builtIn || locked;

  function toggle(section: string, value: boolean) {
    const next = new Set(on);
    if (value) next.add(section);
    else next.delete(section);
    setOn(next);
    setMessage(null);
    start(async () => {
      const r = await setSectionAccess(roleKey, section, value);
      if (!r.ok) {
        setOn(new Set(on));
        setMessage({ ok: false, text: r.error });
      } else setMessage({ ok: true, text: "Saved." });
      router.refresh();
    });
  }

  function rename(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const typed = String(new FormData(e.currentTarget).get("name") ?? "");
    start(async () => {
      const r = await renameRole(roleKey, typed);
      if (r.ok) setRenaming(false);
      setMessage(r.ok ? { ok: true, text: "Renamed." } : { ok: false, text: r.error });
      router.refresh();
    });
  }

  const group = (title: string, list: readonly { key: string; label: string }[]) => (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="mb-1 text-sm font-medium text-ink/70">{title}</legend>
      {list.map((s) => (
        <label key={s.key} className={chip}>
          <input
            type="checkbox"
            checked={locked || on.has(s.key)}
            disabled={locked || pending}
            onChange={(e) => toggle(s.key, e.target.checked)}
            className="h-4 w-4 accent-brand"
          />
          {s.label}
        </label>
      ))}
    </fieldset>
  );

  return (
    <section className={`${card} flex flex-col gap-3`} aria-label={name}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {renaming ? (
          <form onSubmit={rename} className="flex flex-wrap items-center gap-2">
            <input name="name" defaultValue={name} maxLength={40} aria-label="Role name" className={field} autoFocus />
            <button type="submit" disabled={pending} className={secondaryButton}>
              Save name
            </button>
            <button type="button" onClick={() => setRenaming(false)} className="text-sm text-ink/70 underline">
              Cancel
            </button>
          </form>
        ) : (
          <h2 className={sectionTitle}>
            {name}
            <span className="ml-2 text-sm font-normal text-ink/60">
              {people} {people === 1 ? "person" : "people"}
              {builtIn ? "" : " · custom"}
            </span>
          </h2>
        )}
        {!builtIn && !renaming && !confirming && (
          <span className="flex gap-2">
            <button type="button" onClick={() => setRenaming(true)} className={secondaryButton}>
              Rename
            </button>
            <button type="button" onClick={() => setConfirming(true)} className={secondaryButton}>
              Delete
            </button>
          </span>
        )}
      </div>
      {locked && <p className="text-sm text-ink/70">Admins always see everything, so you can&rsquo;t lock yourself out.</p>}
      {group("Sections", APP_SECTIONS)}
      {showTeach && group(locked || roleKey === "teacher" ? "Teaching" : "Teaching (only for people whose account is Teacher)", TEACH_SECTIONS)}
      {confirming && (
        <div role="group" aria-label={`Delete ${name}?`} className="flex flex-wrap items-center gap-2 rounded-xl bg-sand-light p-3">
          <span className="flex-1 text-sm">
            Delete &ldquo;{name}&rdquo;? {people > 0 ? `Its ${people} ${people === 1 ? "person goes" : "people go"} back to their account's role.` : ""}
          </span>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await deleteRole(roleKey);
                if (!r.ok) setMessage({ ok: false, text: r.error });
                setConfirming(false);
                router.refresh();
              })
            }
            className={`${secondaryButton} border-red-800 text-red-800`}
          >
            {pending ? "Deleting…" : "Yes, delete"}
          </button>
          <button type="button" onClick={() => setConfirming(false)} className={secondaryButton}>
            Keep it
          </button>
        </div>
      )}
      <Note message={message} />
    </section>
  );
}

/** Add a custom role, starting from another role's sections. */
export function AddRole({ roles }: { roles: { key: string; name: string }[] }) {
  const router = useRouter();
  const [message, setMessage] = useState<Message>(null);
  const [pending, start] = useTransition();
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    start(async () => {
      const r = await createRole({ name: String(data.get("name") ?? ""), startFrom: String(data.get("startFrom") ?? "") });
      setMessage(r.ok ? { ok: true, text: "Role added. Switch its sections on above, then give it to people from their page in People." } : { ok: false, text: r.error });
      if (r.ok) {
        form.reset();
        router.refresh();
      }
    });
  }
  return (
    <form onSubmit={onSubmit} className={`${card} flex flex-col gap-3`}>
      <h2 className={sectionTitle}>Add a custom role</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Name</span>
          <input name="name" maxLength={40} placeholder="e.g. Assistant teacher" className={field} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm font-medium text-brand">Start with the sections of</span>
          <select name="startFrom" defaultValue="" className={field}>
            <option value="">No sections</option>
            {roles.map((r) => (
              <option key={r.key} value={r.key}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Note message={message} />
      <button type="submit" disabled={pending} className={`${mainButton} self-start`}>
        {pending ? "Adding…" : "Add role"}
      </button>
    </form>
  );
}

/** On a person's page: their custom role, or the role their account gives them. */
export function PersonRolePicker({
  userId,
  current,
  accountRoleName,
  roles,
}: {
  userId: string;
  current: string | null;
  accountRoleName: string;
  roles: { key: string; name: string }[];
}) {
  const router = useRouter();
  const [value, setValue] = useState(current ?? "");
  const [message, setMessage] = useState<Message>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1">
        <span className="text-sm font-medium text-brand">Role for sections</span>
        <select
          value={value}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.value;
            const before = value;
            setValue(next);
            setMessage(null);
            start(async () => {
              const r = await setPersonRole(userId, next);
              if (!r.ok) setValue(before);
              setMessage(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error });
              router.refresh();
            });
          }}
          className={field}
        >
          <option value="">From their account ({accountRoleName})</option>
          {roles.map((r) => (
            <option key={r.key} value={r.key}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      <Note message={message} />
    </div>
  );
}
