import { hasTraining, isGraduate } from "@/lib/levels";
import Link from "next/link";
import { trainingInfo } from "@/lib/trainings-data";
import { getSections, isStaffRole, requireProfile } from "@/lib/auth";
import { appChoices, appPicks, teachChoices, teachPicks, type Choice } from "@/lib/nav";
import { MenuPicker } from "./MenuPicker";
import { createServerClient } from "@/lib/supabase/server";
import { card, pageTitle, sectionTitle, muted, secondaryButton } from "@/components/ui";
import { EmailForm, GoalsForm, NameForm, NotificationForm, PasswordForm, PhoneForm } from "./SettingsForms";
import { VerifyEmailButton } from "@/components/VerifyEmail";
import { JoinButtons, ManageButton, TeacherJoin } from "./MembershipButtons";
import { fulfillCheckout } from "@/lib/payments";
import { stripeReady } from "@/lib/stripe";
import { dollars } from "@/lib/stripe-form";
import { MANAGE_LINE, MEMBERSHIP_INCLUDES, MEMBERSHIP_NAME, renewalLine } from "@/lib/membership";
import { CUE_COACH_NAME, livePlan } from "@/lib/cue-coach";

const PLAN_LABEL: Record<string, string> = {
  free: "Free account",
  member: MEMBERSHIP_NAME,
  trainee: "Student in teacher training",
  alumni: "Graduate",
};

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ reset?: string; checkout?: string }> }) {
  const { reset, checkout } = await searchParams;
  let profile = await requireProfile();
  const supabase = await createServerClient();

  // A password-reset link proves the email too.
  if (reset && !profile.email_verified_at) {
    const { data: verified } = await supabase.rpc("mark_email_verified");
    if (verified) profile = { ...profile, email_verified_at: new Date().toISOString() };
  }

  // Back from Stripe's checkout: record it now, without waiting for Stripe's update to arrive.
  let joined = false;
  if (checkout && /^cs_[A-Za-z0-9_]+$/.test(checkout) && stripeReady()) {
    try {
      const done = await fulfillCheckout(checkout);
      joined = done.paid && done.userId === profile.id && done.kind === "membership";
      if (joined) {
        const { data: fresh } = await supabase.from("profiles").select("*").eq("id", profile.id).single();
        if (fresh) profile = fresh;
      }
    } catch (error) {
      console.error("settings: checkout return failed", error instanceof Error ? error.message : error);
    }
  }

  const [{ data: settings }, { data: auth }, { data: membership }, { data: prices }] = await Promise.all([
    supabase.from("notification_settings").select("training, library, community, email_mode").eq("user_id", profile.id).maybeSingle(),
    supabase.auth.getUser(),
    supabase.from("memberships").select("status, current_period_end, plan").eq("user_id", profile.id).maybeSingle(),
    supabase.from("payment_settings").select("membership_monthly_cents, membership_yearly_cents, teacher_monthly_cents").maybeSingle(),
  ]);
  const memberLive = ["active", "trialing", "past_due"].includes(membership?.status ?? "");
  const coachOnly = livePlan(membership) === "coach";
  const renews = membership?.current_period_end
    ? new Date(membership.current_period_end).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
    : null;
  const email = auth.user?.email ?? profile.email ?? "";
  // A change waiting for confirmation shows until the link in the email is used.
  const pendingEmail = auth.user?.new_email ?? null;
  const isStudent = hasTraining(profile);
  const alumni = isGraduate(profile);
  const sections = await getSections();
  const staff = isStaffRole(profile.role);
  const asChoices = (list: Choice[]) => list.map((c) => ({ key: c.key, label: c.tab.label, icon: c.tab.icon, about: c.about }));

  return (
    <div className="flex flex-col gap-6">
      <h1 className={pageTitle}>Settings</h1>
      <nav aria-label="Settings sections" className="-mt-2 flex flex-wrap gap-2 text-sm">
        {[
          ["#account-card", "Account"],
          ["#membership", "Your plan"],
          ...(alumni ? [["#certificate", "Certificate"]] : []),
          ["#menu", "Your menu"],
          ["#notifications-card", "Notifications"],
        ].map(([href, label]) => (
          <a key={href} href={href} className="rounded-full bg-sand-light px-3 py-1.5 text-brand hover:bg-sand">
            {label}
          </a>
        ))}
      </nav>

      <section id="account-card" className={`${card} flex scroll-mt-24 flex-col gap-4`} aria-labelledby="account">
        <h2 id="account" className={sectionTitle}>
          Account
        </h2>
        <p className={muted}>Your name, the email you sign in with, and a phone the school can reach you on.</p>
        <NameForm name={profile.full_name ?? ""} />
        <EmailForm email={email} pendingEmail={pendingEmail} />
        {profile.email_verified_at ? (
          <p className="text-teal">Your email is verified.</p>
        ) : (
          <div className="flex flex-col gap-2">
            <p>Your email isn&rsquo;t verified yet. We&rsquo;ll send a link to {email}; opening it verifies your email.</p>
            <VerifyEmailButton email={email} />
          </div>
        )}
        <PhoneForm phone={profile.phone} />
      </section>

      <section id="password" className={`${card} flex flex-col gap-3 scroll-mt-24`} aria-labelledby="password-title">
        <h2 id="password-title" className={sectionTitle}>
          Sign-in password
        </h2>
        <p className={muted}>
          {reset ? "Choose your new password below." : "Optional. With a password you can sign in without waiting for an email. Emailed links keep working too."}
        </p>
        <PasswordForm />
      </section>

      <section id="membership" className={`${card} flex scroll-mt-24 flex-col gap-3`} aria-labelledby="plan">
        <h2 id="plan" className={sectionTitle}>
          Your plan
        </h2>
        {joined && (
          <p role="status" className="rounded-xl bg-sand-light p-3 text-teal">
            {coachOnly ? `Welcome to ${CUE_COACH_NAME}!` : "Welcome! You’re a member now. Thank you for supporting the scholarship fund."}
          </p>
        )}
        <p className="text-lg text-brand">
          {PLAN_LABEL[profile.level] ?? "Free account"}
          {isStudent && profile.program ? ` · ${(await trainingInfo(profile.program)).name || profile.program}` : ""}
          {memberLive && membership?.plan === "teacher"
            ? " · Teacher membership"
            : coachOnly
              ? ` · ${CUE_COACH_NAME}`
              : memberLive && profile.level !== "member"
                ? " · Membership"
                : ""}
        </p>
        {memberLive ? (
          <>
            <p className={muted}>
              {membership?.status === "past_due"
                ? `Your last payment didn't go through. Update your card to keep your ${coachOnly ? "Cue Coach plan" : "membership"}.`
                : renews
                  ? renewalLine(coachOnly ? "Cue Coach plan" : "membership", renews)
                  : `Your ${coachOnly ? "Cue Coach plan" : "membership"} is active.`}
            </p>
            <ManageButton label={coachOnly ? "Manage Cue Coach" : "Manage membership"} />
            <p className={muted}>{MANAGE_LINE}</p>
            {coachOnly && (
              <p className={muted}>
                Want live classes and the video library too? The {MEMBERSHIP_NAME} is separate; to switch, cancel Cue Coach first.{" "}
                <Link href="/app/membership" className="font-medium text-brand underline underline-offset-4">
                  See the membership
                </Link>
              </p>
            )}
          </>
        ) : profile.level === "free" && stripeReady() && prices?.membership_monthly_cents ? (
          <>
            <p className={muted}>
              You&rsquo;re on a free account. The {MEMBERSHIP_NAME} gives you {MEMBERSHIP_INCLUDES}, and supports our mission.{" "}
              <Link href="/app/membership" className="font-medium text-brand underline underline-offset-4">
                See what&rsquo;s included
              </Link>
            </p>
            <JoinButtons
              monthly={dollars(prices.membership_monthly_cents)}
              yearly={prices.membership_yearly_cents ? dollars(prices.membership_yearly_cents) : null}
            />
          </>
        ) : null}
        {profile.level !== "trainee" && stripeReady() && prices?.teacher_monthly_cents && membership?.plan !== "teacher" && (
          <div className="flex flex-col gap-2 border-t border-sand-light pt-3">
            <p className="font-medium text-brand">Teacher membership</p>
            <p className={muted}>
              For certified teachers: everything in the membership, plus the Cue Coach for up to 10 practices a day. Every membership supports the
              scholarship fund.
            </p>
            {memberLive ? (
              <p className={muted}>To switch, cancel your current membership under Manage membership, then join as a teacher.</p>
            ) : (
              <TeacherJoin monthly={dollars(prices.teacher_monthly_cents)} />
            )}
          </div>
        )}
        {(profile.level === "free" || profile.level === "member") && (
          <a href="/app/enrol" className="self-start font-medium text-brand underline underline-offset-4">
            Join a teacher training
          </a>
        )}
      </section>

      {alumni && (
        <section id="certificate" className={`${card} flex scroll-mt-24 flex-col gap-3`} aria-labelledby="certificate-title">
          <h2 id="certificate-title" className={sectionTitle}>
            Your certificate
          </h2>
          <p className={muted}>Your certificate of completion will be here once the school adds it. We&rsquo;ll let you know when it&rsquo;s ready.</p>
        </section>
      )}

      <section id="goals" className={`${card} flex scroll-mt-24 flex-col gap-3`} aria-labelledby="goals-title">
        <h2 id="goals-title" className={sectionTitle}>
          Weekly goals
        </h2>
        <p className={muted}>Streaks count weeks in a row. A goal fills the ring on your Home cards as the week goes.</p>
        <GoalsForm
          practice={profile.practice_goal}
          study={profile.study_goal}
          showStudy={hasTraining(profile)}
        />
      </section>

      <section id="menu" className={`${card} flex scroll-mt-24 flex-col gap-3`} aria-labelledby="menu-title">
        <h2 id="menu-title" className={sectionTitle}>
          Your menu
        </h2>
        <p className={muted}>Choose the places you use most and their order. Everything else is one tap away under More, at the top of the screen.</p>
        <MenuPicker
          kind="app"
          first="Home"
          choices={asChoices(appChoices(sections))}
          initial={appPicks(sections, profile.menu_tabs)}
          usual={appPicks(sections)}
        />
      </section>

      {staff && (
        <section className={`${card} flex flex-col gap-3`} aria-labelledby="teach-menu-title">
          <h2 id="teach-menu-title" className={sectionTitle}>
            Your teaching menu
          </h2>
          <p className={muted}>The tabs you see in Teach mode, after Today.</p>
          <MenuPicker
            kind="teach"
            first="Today"
            choices={asChoices(teachChoices(profile.role, sections))}
            initial={teachPicks(profile.role, sections, profile.teach_menu_tabs)}
            usual={teachPicks(profile.role, sections)}
          />
        </section>
      )}

      <section id="notifications-card" className={`${card} flex scroll-mt-24 flex-col gap-3`} aria-labelledby="notifications">
        <h2 id="notifications" className={sectionTitle}>
          Notifications
        </h2>
        <NotificationForm
          isStudent={isStudent}
          initial={{
            training: settings?.training ?? true,
            library: settings?.library ?? true,
            community: settings?.community ?? true,
            emailMode: settings?.email_mode ?? "daily",
          }}
        />
      </section>

      <p className="text-sm text-ink/70">
        Need a hand?{" "}
        <Link href="/app/help" className="font-medium text-brand underline underline-offset-4">
          Help
        </Link>{" "}
        ·{" "}
        <Link href="/app/guide" className="font-medium text-brand underline underline-offset-4">
          Getting started
        </Link>
      </p>

      <form action="/auth/signout" method="post">
        <button type="submit" className={`${secondaryButton} w-full sm:w-auto`}>
          Sign out
        </button>
      </form>
    </div>
  );
}
