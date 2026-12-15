import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { card, pageTitle, sectionTitle, muted, secondaryButton } from "@/components/ui";
import { EmailForm, NameForm, NotificationForm, PasswordForm } from "./SettingsForms";

const PLAN_LABEL: Record<string, string> = {
  free: "Free account",
  member: "Member",
  trainee: "Student in teacher training",
  alumni: "Graduate",
};
const PROGRAM_LABEL: Record<string, string> = { "200HR": "Radiance (200HR)", "300HR": "Embodiment (300HR)" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const { reset } = await searchParams;
  const profile = await requireProfile();
  const supabase = await createServerClient();
  const [{ data: settings }, { data: auth }] = await Promise.all([
    supabase.from("notification_settings").select("training, library, community, email_mode").eq("user_id", profile.id).maybeSingle(),
    supabase.auth.getUser(),
  ]);
  const email = auth.user?.email ?? profile.email ?? "";
  // A change waiting for confirmation shows until the link in the email is used.
  const pendingEmail = auth.user?.new_email ?? null;
  const isStudent = profile.level === "trainee" || profile.level === "alumni";

  return (
    <div className="flex flex-col gap-6">
      <h1 className={pageTitle}>Settings</h1>

      <section className={`${card} flex flex-col gap-4`} aria-labelledby="account">
        <h2 id="account" className={sectionTitle}>
          Account
        </h2>
        <NameForm name={profile.full_name ?? ""} />
        <EmailForm email={email} pendingEmail={pendingEmail} />
      </section>

      <section id="password" className={`${card} flex flex-col gap-3 scroll-mt-24`} aria-labelledby="password-title">
        <h2 id="password-title" className={sectionTitle}>
          Password
        </h2>
        <p className={muted}>
          {reset ? "Choose your new password below." : "Optional. With a password you can sign in without waiting for an email. Emailed links keep working too."}
        </p>
        <PasswordForm />
      </section>

      <section className={`${card} flex flex-col gap-3`} aria-labelledby="notifications">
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

      <section className={`${card} flex flex-col gap-2`} aria-labelledby="plan">
        <h2 id="plan" className={sectionTitle}>
          Your plan
        </h2>
        <p className="text-lg text-brand">
          {PLAN_LABEL[profile.level] ?? "Free account"}
          {isStudent && profile.program ? ` · ${PROGRAM_LABEL[profile.program] ?? profile.program}` : ""}
        </p>
        <p className={muted}>Membership sign-up and billing will be managed here soon.</p>
      </section>

      <form action="/auth/signout" method="post">
        <button type="submit" className={`${secondaryButton} w-full sm:w-auto`}>
          Sign out
        </button>
      </form>
    </div>
  );
}
