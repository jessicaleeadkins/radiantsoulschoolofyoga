import { cookies } from "next/headers";
import { readViewAs, VIEW_AS_COOKIE } from "@/lib/view-as";
import { getSections, requireProfile, isStaffRole } from "@/lib/auth";
import { AppHeader } from "@/components/AppHeader";
import { createServerClient } from "@/lib/supabase/server";
import { page } from "@/components/ui";
import { Tour } from "@/components/Tour";
import { tourFor } from "@/lib/guide";
import { landingFor } from "@/lib/next-path";
import { COACH_TRIAL } from "@/lib/coach";
import { VerifyEmailBanner } from "@/components/VerifyEmail";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  // Unread notifications for the bell.
  const supabase = await createServerClient();
  const [{ data: unread }, { data: messages }, sections, { data: auth }] = await Promise.all([
    supabase.rpc("sync_my_notifications"),
    supabase.rpc("my_unread_messages"),
    getSections(),
    supabase.auth.getUser(),
  ]);
  const viewing = readViewAs((await cookies()).get(VIEW_AS_COOKIE)?.value, profile.id);
  const tour = tourFor(profile, sections, {
    coachSignup: landingFor(auth.user?.user_metadata) === "/app/coach",
    freePractices: COACH_TRIAL,
  });
  return (
    <>
      <AppHeader
        showTeach={isStaffRole(profile.role)}
        role={profile.role}
        sections={sections}
        menu={profile.menu_tabs}
        teachMenu={profile.teach_menu_tabs}
        unread={(unread as number | null) ?? 0}
        messages={(messages as number | null) ?? 0}
        viewing={viewing}
      />
      {tour && <Tour key={tour.kind} kind={tour.kind} steps={tour.steps} />}
      <main className={page}>
        {/* Until their email is verified; not while viewing as someone, or on demo accounts. */}
        {!profile.email_verified_at && !viewing && !profile.is_demo && auth.user?.email && <VerifyEmailBanner email={auth.user.email} />}
        {children}
      </main>
    </>
  );
}
