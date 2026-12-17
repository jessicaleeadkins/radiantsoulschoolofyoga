import { createServerClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";
import { SubNav, REVIEW_PAGES } from "@/components/SubNav";
import { directionLabel, regionLabel } from "@/lib/assists";
import { PoseFigure } from "@/components/PoseFigure";
import { DraftForm, ScenarioActions, ScenarioForm, type ScenarioRow } from "./AssistForms";
import { card, muted, pageTitle, sectionTitle } from "@/components/ui";

export const metadata = { title: "Hands-on assist scenarios" };

function Scenario({ s }: { s: ScenarioRow }) {
  return (
    <li className={`${card} flex flex-col gap-3`}>
      <div className="flex items-start gap-3">
        <PoseFigure name={s.pose} size={56} />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-ink/60">
            {s.pose}
            {s.drafted_by_ai ? " · drafted by the coach" : ""}
          </p>
          <p className="font-medium text-brand">{s.title}</p>
          <p className="mt-1">{s.situation}</p>
        </div>
      </div>
      <div className="rounded-xl bg-sand-light p-3 text-sm">
        {s.should_touch ? (
          <>
            <p>
              <span className="font-medium">Hands:</span>{" "}
              {s.regions.map((r) => `${regionLabel(r)}${s.directions[r] ? ` (${directionLabel(s.directions[r])})` : ""}`).join(", ")}
            </p>
            {s.key_cue && <p className="mt-1 italic">&ldquo;{s.key_cue}&rdquo;</p>}
            {s.alternative && <p className="mt-1">No-touch option: {s.alternative}</p>}
          </>
        ) : (
          <p>
            <span className="font-medium">No touch.</span> {s.alternative}
          </p>
        )}
        {s.why && <p className="mt-1 text-ink/80">{s.why}</p>}
        {s.contraindications && <p className="mt-1 text-ink/70">Not for: {s.contraindications}</p>}
      </div>
      <ScenarioActions s={s} />
    </li>
  );
}

/** Teachers draft, check and approve the scenarios 300-hour trainees practice hands-on assists with. */
export default async function TeachAssistsPage() {
  await requireStaff();
  const supabase = await createServerClient();
  const { data } = await supabase
    .from("assist_scenarios")
    .select("id, pose, title, situation, should_touch, regions, directions, key_cue, alternative, why, contraindications, status, drafted_by_ai")
    .order("pose")
    .order("created_at", { ascending: false });
  const rows: ScenarioRow[] = (data ?? []).map((r) => ({ ...r, directions: (r.directions ?? {}) as Record<string, string> }));
  const drafts = rows.filter((r) => r.status === "draft");
  const approved = rows.filter((r) => r.status === "approved");

  return (
    <div className="flex flex-col gap-6">
      <SubNav label="Review" items={REVIEW_PAGES} current="/teach/coach/assists" />
      <div>
        <h1 className={pageTitle}>Hands-on assist scenarios</h1>
        <p className={muted}>
          300-hour trainees practice assists with these. Nothing reaches them until a teacher approves it, and the answers stay hidden until they
          answer.
        </p>
      </div>
      <DraftForm />
      <details className={card}>
        <summary className="cursor-pointer font-medium text-brand">Write one yourself</summary>
        <div className="mt-4">
          <ScenarioForm />
        </div>
      </details>
      <section className="flex flex-col gap-3">
        <h2 className={sectionTitle}>Waiting for your check ({drafts.length})</h2>
        {drafts.length === 0 ? <p className={muted}>Nothing waiting.</p> : <ul className="flex flex-col gap-3">{drafts.map((s) => <Scenario key={s.id} s={s} />)}</ul>}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className={sectionTitle}>Approved ({approved.length})</h2>
        {approved.length === 0 ? (
          <p className={muted}>None yet. Approved scenarios appear for 300-hour trainees under Coach → Hands-on assists.</p>
        ) : (
          <ul className="flex flex-col gap-3">{approved.map((s) => <Scenario key={s.id} s={s} />)}</ul>
        )}
      </section>
    </div>
  );
}
