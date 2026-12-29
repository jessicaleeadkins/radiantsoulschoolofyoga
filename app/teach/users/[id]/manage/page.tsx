import { includesMembership, livePlan } from "@/lib/cue-coach";
import Link from "next/link";
import { getTrainings } from "@/lib/trainings-data";
import { labelMap } from "@/lib/trainings";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { dollars } from "@/lib/stripe-form";
import { PURCHASE_LABEL } from "@/lib/people";
import { AccountControls, TrainingsList, UserRow } from "@/app/teach/users/UserRow";
import { roleLabel } from "@/lib/admin";
import { PersonRolePicker } from "@/app/teach/roles/RolesManager";
import { accountRole } from "@/lib/sections";
import { card, muted, pageTitle, secondaryButton, sectionTitle } from "@/components/ui";

function day(iso: string | null | undefined) {
  return iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" }) : null;
}

/** One person: details, password and access, membership and payments, training. */
export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireAdmin();
  const supabase = await createServerClient();
  const { data: person } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, level, program, cohort_id, created_at, disabled_at, custom_role, membership_comp")
    .eq("id", id)
    .maybeSingle();
  if (!person) notFound();

  const [{ data: cohorts }, { data: membership }, { data: purchases }, { data: enrolments }, { data: roles }, { data: inTrainings }] = await Promise.all([
    supabase.from("cohorts").select("id, name, program").order("program"),
    supabase.from("memberships").select("status, current_period_end, plan").eq("user_id", id).maybeSingle(),
    supabase.from("purchases").select("id, kind, amount_cents, created_at").eq("user_id", id).order("created_at", { ascending: false }),
    supabase.from("enrolments").select("id, program, plan, status, paid_cents, total_cents, discount_note").eq("user_id", id).order("created_at"),
    supabase.from("access_roles").select("key, name, built_in").order("sort").order("name"),
    supabase.from("training_enrolments").select("training_code, status, cohort_id, graduated_on").eq("user_id", id).order("started_on"),
  ]);
  const builtInName = (roles ?? []).find((r) => r.key === accountRole(person))?.name ?? "their account";
  const customRoles = (roles ?? []).filter((r) => !r.built_in).map((r) => ({ key: r.key, name: r.name }));
  const isMe = person.id === me.id;
  const total = (purchases ?? []).reduce((sum, p) => sum + p.amount_cents, 0);
  const memberLive = includesMembership(livePlan(membership));
  const coachOnly = livePlan(membership) === "coach";
  const isStudent = (inTrainings ?? []).length > 0;

  const trainings = await getTrainings();
  const shortName = labelMap(trainings, true);
  return (
    <div className="flex flex-col gap-6">
      <Link href="/teach/users" className="text-brand underline-offset-4 hover:underline">
        ← People
      </Link>
      <div>
        <h1 className={pageTitle}>
          {person.full_name || person.email}
          {isMe && <span className="ml-2 text-base font-normal text-accent">(you)</span>}
        </h1>
        <p className={muted}>
          {person.email} · joined {day(person.created_at)}
          {(person.role === "member" || person.role === "student") && !person.disabled_at && (
            <>
              {" · "}
              <Link href={`/app/messages/new?to=person:${person.id}`} className="text-brand underline-offset-4 hover:underline">
                Send a message
              </Link>
            </>
          )}
        </p>
        {person.disabled_at && (
          <p className="mt-2 inline-block rounded-full bg-red-100 px-3 py-1 text-sm font-medium text-red-900">Turned off since {day(person.disabled_at)}</p>
        )}
      </div>

      <section className={`${card} flex flex-col gap-3`}>
        <h2 className={sectionTitle}>Details</h2>
        <p className="text-sm text-ink/70">
          {roleLabel(person.role)}
          {person.role === "member" || person.role === "student"
            ? ` · ${person.level === "trainee" ? "member perks included while in training" : person.level === "member" ? "has the membership" : person.level === "alumni" ? "graduate, no membership" : "free account"}`
            : ""}
        </p>
        <UserRow user={person} paidMembership={memberLive} />
        {person.role === "admin" ? (
          <p className="text-sm text-ink/70">Admins see every section.</p>
        ) : customRoles.length > 0 ? (
          <PersonRolePicker userId={person.id} current={person.custom_role} accountRoleName={builtInName} roles={customRoles} />
        ) : (
          <p className="text-sm text-ink/70">
            Sees what the {builtInName} role sees. You can make custom roles in{" "}
            <Link href="/teach/roles" className="font-medium text-brand underline underline-offset-4">
              Roles
            </Link>
            .
          </p>
        )}
      </section>

      <section className={`${card} flex flex-col gap-3`}>
        <h2 className={sectionTitle}>Trainings</h2>
        <p className={muted}>Anyone in a training is a Student. Member perks come with being in a training; graduates keep their training to look back on.</p>
        <TrainingsList
          userId={person.id}
          enrolments={inTrainings ?? []}
          trainings={trainings.map((t) => ({ code: t.code, name: t.name, archived: t.archived }))}
          cohorts={cohorts ?? []}
        />
      </section>

      <section className={`${card} flex flex-col gap-3`}>
        <h2 className={sectionTitle}>Membership and payments</h2>
        <p>
          {coachOnly
            ? `Cue Coach${membership?.current_period_end ? `, renews ${day(membership.current_period_end)}` : ""}${membership?.status === "past_due" ? " · last payment failed" : ""}`
            : memberLive
            ? `Member${membership?.current_period_end ? `, renews ${day(membership.current_period_end)}` : ""}${membership?.status === "past_due" ? " · last payment failed" : ""}`
            : membership?.status === "canceled"
              ? "Membership ended"
              : "No membership"}
        </p>
        {(enrolments ?? []).map((e) => (
          <p key={e.id} className="text-sm">
            {shortName[e.program] ?? e.program} training · {e.status === "requested" ? "asked to join" : e.status} · paid {dollars(e.paid_cents)}
            {e.total_cents !== null && ` of ${dollars(e.total_cents)}`}
            {e.discount_note && ` (${e.discount_note})`}
          </p>
        ))}
        {(purchases ?? []).length > 0 ? (
          <>
            <ul className="flex flex-col gap-1 text-sm text-ink/80">
              {(purchases ?? []).slice(0, 20).map((p) => (
                <li key={p.id} className="flex justify-between gap-3">
                  <span>
                    {day(p.created_at)} · {PURCHASE_LABEL[p.kind] ?? p.kind}
                  </span>
                  <span>{dollars(p.amount_cents)}</span>
                </li>
              ))}
            </ul>
            <p className="text-sm font-medium">Total paid: {dollars(total)}</p>
          </>
        ) : (
          <p className={muted}>No payments yet.</p>
        )}
      </section>

      <section className={`${card} flex flex-col gap-3`}>
        <h2 className={sectionTitle}>Password and access</h2>
        <AccountControls user={person} isMe={isMe} />
      </section>

      {!isMe && (
        <section className="flex flex-wrap gap-2">
          {isStudent && (
            <Link href={`/teach/students/${person.id}`} className={secondaryButton}>
              Their curriculum
            </Link>
          )}
          <Link href={`/teach/coach?student=${person.id}`} className={secondaryButton}>
            Cue Coach scorecards
          </Link>
          <Link href={`/teach/users/${person.id}`} className={secondaryButton}>
            See the app as them
          </Link>
        </section>
      )}
    </div>
  );
}
