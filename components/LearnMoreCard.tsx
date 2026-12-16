import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { InterestButton } from "@/components/InterestButton";
import { card, eyebrow, muted } from "@/components/ui";

/** For graduates: an invitation to the 300-hour training. (Members and free accounts see "Ready to teach?" on Home.) */
export async function LearnMoreCard() {
  const me = await requireProfile();
  if (me.role !== "student" || me.level !== "alumni") return null;
  const supabase = await createServerClient();
  const { data: interest } = await supabase.from("ytt_interest").select("program").eq("user_id", me.id).maybeSingle();
  const graduate = me.level === "alumni";
  return (
    <section className={`${card} flex flex-col gap-3`} aria-labelledby="learn-more">
      <p className={eyebrow}>{graduate ? "Keep growing" : "Go deeper"}</p>
      <h2 id="learn-more" className="text-lg font-medium text-brand">
        {graduate ? "Ready for the 300-hour training?" : "Want to learn more about yoga?"}
      </h2>
      <p className={muted}>
        {graduate
          ? "Embodiment 300-hour builds on your training with hands-on adjustments, subtle anatomy and Sanskrit."
          : "Radiance 200-hour teacher training is for anyone who wants to deepen their practice, whether or not they plan to teach. Scholarships are available."}
      </p>
      <InterestButton program={graduate ? "300HR" : "200HR"} already={Boolean(interest)} />
      <Link href="/app/enrol" className="self-start text-sm font-medium text-brand underline underline-offset-4">
        See the trainings and prices
      </Link>
    </section>
  );
}
