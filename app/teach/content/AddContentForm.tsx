"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { addContent } from "@/app/teach/content/actions";
import { TrackField } from "@/app/teach/content/ContentManager";
import { CategoryPicks, ModulePicker } from "@/app/teach/content/ModulePicker";
import { PromptsEditor } from "@/app/teach/content/PromptsEditor";
import { ASSIGNMENT_KIND_LABEL, type AssignmentKind } from "@/lib/guided";
import { card, field, mainButton } from "@/components/ui";

type ModuleOption = { id: string; program: string; number: number; title: string };
type CategoryOption = { id: string; program: string; name: string };

const TYPES = [
  { value: "youtube", label: "Virtual class (YouTube)" },
  { value: "canva", label: "On-demand lecture (Canva)" },
  { value: "assignment", label: "Essay, reflection or reading" },
  { value: "reading", label: "Text lesson" },
  { value: "link", label: "Other link" },
] as const;
type ContentType = (typeof TYPES)[number]["value"];

export function AddContentForm({
  modules,
  categories,
  initialModuleId = "",
  onlyFor = null,
  tracks = [],
  names,
  shortNames,
}: {
  modules: ModuleOption[];
  categories: CategoryOption[];
  /** Preselected when arriving from a module's "Add to this module". */
  initialModuleId?: string;
  /** Adding extra work for one student: only they will see it. */
  onlyFor?: { id: string; name: string } | null;
  /** Elective tracks already in use (300HR). */
  tracks?: string[];
  /** Training names by code, in their order (and short ones for small labels). */
  names?: Record<string, string>;
  shortNames?: Record<string, string>;
}) {
  const router = useRouter();
  const [type, setType] = useState<ContentType>("youtube");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [formKey, setFormKey] = useState(0);
  const start = modules.some((m) => m.id === initialModuleId) ? initialModuleId : "";
  // Extra work for one student goes into one module; everything else can go into several, or none yet.
  const [moduleId, setModuleId] = useState(start);
  const [moduleIds, setModuleIds] = useState<string[]>(start ? [start] : []);
  const [assignmentKind, setAssignmentKind] = useState<AssignmentKind>("essay");
  const program = modules.find((m) => m.id === moduleId)?.program;
  const chosen = onlyFor ? (moduleId ? [moduleId] : []) : moduleIds;
  const programs = [...new Set(modules.filter((m) => chosen.includes(m.id)).map((m) => m.program))];

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setMessage(null);
    startTransition(async () => {
      const result = await addContent({ ...data, type, assignmentKind, ...(onlyFor ? {} : { moduleIds }) });
      if (result.ok) {
        setMessage({
          ok: true,
          text:
            chosen.length === 0
              ? "Saved to the content bank. Place it in modules from Teach → Curriculum → Content bank."
              : chosen.length === 1
                ? "Published. Students see it once its module is open."
                : `Published in ${chosen.length} modules. Students see it once each module is open.`,
        });
        setFormKey((k) => k + 1);
        setModuleIds(start ? [start] : []);
        router.refresh();
      } else setMessage({ ok: false, text: result.error });
    });
  }

  const needsUrl = type === "youtube" || type === "canva" || type === "link";

  return (
    <form key={formKey} onSubmit={onSubmit} className={`${card} flex flex-col gap-4`}>
      {onlyFor && (
        <p className="rounded-xl bg-sand-light p-3 text-sm">
          Extra work for <strong>{onlyFor.name}</strong>. Only they will see it, in the module you pick.
        </p>
      )}
      {!onlyFor && (
        <ModulePicker
          modules={modules}
          selected={moduleIds}
          onChange={setModuleIds}
          names={names}
          hint="Tick every module this goes into, in any training. Write it once: edits later update every module. Leave all empty to save it to the content bank for later."
        />
      )}
      {onlyFor && (
      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Module</span>
        <select name="moduleId" required className={field} value={moduleId} onChange={(e) => setModuleId(e.target.value)}>
          <option value="" disabled>
            Pick a module
          </option>
          {[...new Set([...Object.keys(names ?? {}), ...modules.map((m) => m.program)])]
            .filter((p) => modules.some((m) => m.program === p))
            .map((p) => (
            <optgroup key={p} label={names?.[p] ?? p}>
              {modules
                .filter((m) => m.program === p)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    Module {m.number}: {m.title}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 font-medium text-brand">What are you adding?</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {TYPES.map((t) => (
            <label
              key={t.value}
              className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border-2 border-sand bg-white px-3 has-[:checked]:border-brand has-[:checked]:bg-sand-light"
            >
              <input type="radio" name="kindChoice" checked={type === t.value} onChange={() => setType(t.value)} className="h-5 w-5 accent-brand" />
              {t.label}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Title</span>
        <input name="title" required className={field} />
      </label>

      {needsUrl && (
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Link</span>
          <input name="url" type="url" required inputMode="url" placeholder={type === "canva" ? "https://canva.link/…" : "https://"} className={field} />
          {type === "canva" && <span className="text-sm text-ink/70">In Canva: Share → anyone with the link can view → copy link.</span>}
        </label>
      )}

      {type !== "assignment" && (
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Brief description (optional)</span>
          <textarea name="summary" rows={4} className={`${field} py-3`} />
          <span className="text-sm text-ink/70">Students see the first two lines on the module page and all of it when they open the lesson.</span>
        </label>
      )}

      {type === "reading" && (
        <label className="flex flex-col gap-1">
          <span className="font-medium text-brand">Reading text</span>
          <textarea name="body" rows={8} required className={`${field} py-3`} />
        </label>
      )}

      {type === "assignment" && (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-medium text-brand">Kind</legend>
            <div className="flex flex-wrap gap-2">
              {(["essay", "guided", "reading"] as const).map((k) => (
                <label
                  key={k}
                  className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border-2 border-sand bg-white px-3 has-[:checked]:border-brand has-[:checked]:bg-sand-light"
                >
                  <input type="radio" name="kindPick" checked={assignmentKind === k} onChange={() => setAssignmentKind(k)} className="h-5 w-5 accent-brand" />
                  {k === "reading" ? "Reading assignment" : ASSIGNMENT_KIND_LABEL[k]}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-1">
            <span className="font-medium text-brand">
              {assignmentKind === "essay" ? "Essay prompt" : assignmentKind === "guided" ? "Introduction (optional)" : "What to read, and what to send back"}
            </span>
            <textarea name="instructions" rows={assignmentKind === "guided" ? 4 : 8} className={`${field} py-3`} />
          </label>
          {assignmentKind === "guided" && <PromptsEditor />}
          <div key={assignmentKind} className="grid gap-3 sm:grid-cols-3">
            {assignmentKind !== "guided" && (
              <>
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-brand">Min words</span>
                  <input name="minWords" type="number" min={1} defaultValue={assignmentKind === "essay" ? 300 : ""} className={field} />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-brand">Max words</span>
                  <input name="maxWords" type="number" min={1} max={20000} defaultValue={assignmentKind === "essay" ? 3000 : ""} className={field} />
                </label>
              </>
            )}
            <label className="flex flex-col gap-1">
              <span className="font-medium text-brand">Credit (minutes)</span>
              <input name="creditMinutes" type="number" min={0} max={600} defaultValue={assignmentKind === "reading" ? 90 : 60} className={field} />
            </label>
          </div>
          {onlyFor ? (
            <label className="flex flex-col gap-1">
              <span className="font-medium text-brand">Counts toward</span>
              <select name="categoryId" className={field} defaultValue="">
                <option value="">No hours</option>
                {categories
                  .filter((c) => c.program === program)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
              {!program && <span className="text-sm text-ink/70">Pick a module first to see its categories.</span>}
            </label>
          ) : (
            <CategoryPicks programs={programs} categories={categories} names={shortNames} />
          )}
          <label className="flex flex-col gap-1">
            <span className="font-medium text-brand">Due date (optional)</span>
            <input name="dueOn" type="date" className={field} />
          </label>
        </>
      )}

      {programs.includes("300HR") && <TrackField value="" tracks={tracks} id="new-item-track" />}
      {onlyFor && <input type="hidden" name="onlyFor" value={onlyFor.id} />}

      <label className="flex flex-col gap-1">
        <span className="font-medium text-brand">Content note (optional)</span>
        <input name="contentNote" placeholder="For example: breath retention, discussion of trauma" className={field} />
        <span className="text-sm text-ink/70">Students see this first and can choose to come back later.</span>
      </label>

      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-teal" : "text-red-800"}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={pending} className={mainButton}>
        {pending ? "Saving…" : chosen.length === 0 ? "Save to the content bank" : chosen.length > 1 ? `Publish in ${chosen.length} modules` : "Publish"}
      </button>
    </form>
  );
}
