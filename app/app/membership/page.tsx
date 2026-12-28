import Link from "next/link";
import { requireProfile, isStaffRole } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { fulfillCheckout } from "@/lib/payments";
import { stripeReady } from "@/lib/stripe";
import { dollars } from "@/lib/stripe-form";
import { Icon } from "@/components/Icon";
import { card, eyebrow, muted, pageTitle, sectionTitle } from "@/components/ui";
import { JoinButtons, ManageButton } from "@/app/app/settings/MembershipButtons";
import { MANAGE_LINE, MEMBERSHIP_NAME, renewalLine } from "@/lib/membership";
import { includesMembership, livePlan } from "@/lib/cue-coach";

export const metadata = { title: "Membership" };

const MEMBERS_GET = ["Every live class, free: join any live-stream class", "The full video library, any time", "Community"];

function Ticks({ items }: { items: (string | null)[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.filter((i): i is string => Boolean(i)).map((i) => (
        <li key={i} className="flex items-start gap-2">
          <Icon name="check" className="mt-1 h-4 w-4 shrink-0 text-teal" />
          <span>{i}</span>
        </li>
      ))}
    </ul>
  );
}

/** What a free account includes, what the Unlimited Online Streaming Membership adds, and the mission it supports. */
export default async function MembershipPage({ searchParams }: { searchParams: Promise<{ checkout?: string }> }) {
  const { checkout } = await searchParams;
  let profile = await requireProfile();
  const supabase = await createServerClient();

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
      console.error("membership: checkout return failed", error instanceof Error ? error.message : error);
    }
  }

  const [{ data: membership }, { data: prices }] = await Promise.all([
    supabase.from("memberships").select("status, current_period_end, plan").eq("user_id", profile.id).maybeSingle(),
    supabase
      .from("payment_settings")
      .select("membership_monthly_cents, membership_yearly_cents, video_cents, video_rental_cents, class_cents, free_classes_per_month")
      .maybeSingle(),
  ]);
  // Cue Coach on its own isn't the membership.
  const memberLive = includesMembership(livePlan(membership));
  const coachOnly = livePlan(membership) === "coach";
  // The school can give the membership without a card.
  const givenFree = !memberLive && profile.membership_comp;
  const includedByTraining = profile.level === "trainee" || isStaffRole(profile.role);
  const free = !memberLive && !givenFree && !includedByTraining;
  const freeClasses = prices?.free_classes_per_month;
  const monthly = prices?.membership_monthly_cents ? dollars(prices.membership_monthly_cents) : null;
  const video = prices?.video_cents ? dollars(prices.video_cents) : null;
  const rental = prices?.video_rental_cents ? dollars(prices.video_rental_cents) : null;
  const dropIn = prices?.class_cents ? dollars(prices.class_cents) : null;
  const renews = membership?.current_period_end
    ? new Date(membership.current_period_end).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })
    : null;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className={eyebrow}>Your plan</p>
        <h1 className={pageTitle}>
          {memberLive || givenFree ? MEMBERSHIP_NAME : includedByTraining ? "Included with your training" : "You're on a free account"}
        </h1>
      </div>

      {joined && (
        <p role="status" className="rounded-xl bg-sand-light p-4 text-teal">
          Welcome! You&rsquo;re a member now. Thank you for being part of our mission.
        </p>
      )}

      {free && (
        <>
          <section className={`${card} flex flex-col gap-3`} aria-labelledby="free-title">
            <h2 id="free-title" className={sectionTitle}>
              Your free account
            </h2>
            <p className={muted}>Your free account is free, always. It includes:</p>
            <Ticks
              items={[
                "The class schedule",
                freeClasses == null
                  ? "Free community classes"
                  : freeClasses > 0
                    ? `Up to ${freeClasses} free community classes a month`
                    : null,
                dropIn ? `Drop in to a live class for ${dropIn}` : "Drop in to a live class, paying per class",
                "A few free videos in the Video library",
                video && rental
                  ? `Preview any other video, then watch it for 48 hours (${rental}) or keep it (${video})`
                  : "Preview any other video, then buy it to watch",
                "Community",
              ]}
            />
            <p className={muted}>The full video library and free live classes are for members.</p>
          </section>

          <section className="flex flex-col gap-4 rounded-2xl bg-brand p-5 text-white" aria-labelledby="next-title">
            <p className="text-xs font-medium uppercase tracking-wider text-white/80">Your next step</p>
            <h2 id="next-title" className="text-xl font-medium">
              {MEMBERSHIP_NAME}
              {monthly ? ` · ${monthly}/month` : ""}
            </h2>
            <ul className="flex flex-col gap-2">
              {MEMBERS_GET.map((i) => (
                <li key={i} className="flex items-start gap-2">
                  <Icon name="check" className="mt-1 h-4 w-4 shrink-0" />
                  <span>{i}</span>
                </li>
              ))}
            </ul>
            <p className="text-white/90">Every membership supports our mission: scholarships, community outreach and accessible programming.</p>
            <div className="rounded-xl bg-white p-4 text-ink">
              {coachOnly ? (
                <p>You have Cue Coach. To switch to the membership, cancel Cue Coach under Manage Cue Coach in Settings, then join here.</p>
              ) : stripeReady() && monthly ? (
                <JoinButtons monthly={monthly} yearly={prices?.membership_yearly_cents ? dollars(prices.membership_yearly_cents) : null} />
              ) : (
                <p>Joining online opens soon. Ask us at the studio in the meantime.</p>
              )}
            </div>
          </section>

          {video && (
            <p className={muted}>
              Just want one class?{" "}
              <Link href="/app/library" className="font-medium text-brand underline underline-offset-4">
                Pick a video
              </Link>{" "}
              and watch it for 48 hours{rental ? ` (${rental})` : ""} or keep it ({video}).
            </p>
          )}
        </>
      )}

      {memberLive && (
        <section className={`${card} flex flex-col gap-3`} aria-labelledby="member-title">
          <h2 id="member-title" className={sectionTitle}>
            You&rsquo;re a member
          </h2>
          <Ticks items={MEMBERS_GET} />
          <p className={muted}>
            {membership?.status === "past_due"
              ? "Your last payment didn't go through. Update your card to keep your membership."
              : renews
                ? renewalLine("membership", renews)
                : "Your membership is active."}
          </p>
          <ManageButton />
          <p className={muted}>{MANAGE_LINE}</p>
        </section>
      )}

      {givenFree && (
        <section className={`${card} flex flex-col gap-3`} aria-labelledby="gift-title">
          <h2 id="gift-title" className={sectionTitle}>
            Your membership is a gift from the school
          </h2>
          <Ticks items={MEMBERS_GET} />
        </section>
      )}

      {includedByTraining && !memberLive && !givenFree && (
        <section className={`${card} flex flex-col gap-3`} aria-labelledby="training-title">
          <h2 id="training-title" className={sectionTitle}>
            Everything a member gets comes with your training, while you&rsquo;re in it
          </h2>
          <Ticks items={MEMBERS_GET} />
        </section>
      )}

      <section className={`${card} flex flex-col gap-3`} aria-labelledby="mission-title">
        <h2 id="mission-title" className={sectionTitle}>
          Your Membership Makes a Difference
        </h2>
        <p>
          Your membership is more than access to classes, resources, and opportunities for personal growth. It is also a meaningful part of how we bring
          our mission to life.
        </p>
        <p>
          Through your continued support, we are able to invest in community outreach, scholarship opportunities, accessible programming, and initiatives
          that help make yoga, education, and wellness more inclusive.
        </p>
        <p>
          We believe that everyone deserves opportunities to explore movement, connection, self-discovery, and well-being in ways that honor their unique
          experiences, identities, and needs.
        </p>
        <p>
          Your membership helps us create spaces rooted in compassion, choice, belonging, and collective care. Together, we are nurturing a community where
          personal growth and community well-being can exist side by side.
        </p>
        <p>Thank you for being part of a community that believes wellness should be accessible, welcoming, and shared.</p>
      </section>

      <p className={muted}>
        Certified teacher? The Teacher membership adds the Cue Coach.{" "}
        <Link href="/app/settings#membership" className="font-medium text-brand underline underline-offset-4">
          See it in Settings
        </Link>
      </p>
    </div>
  );
}
