import Link from "next/link";
import { notFound } from "next/navigation";
import { isStaffRole, requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { toEmbedUrl } from "@/lib/embeds";
import { fulfillCheckout } from "@/lib/payments";
import { stripeReady } from "@/lib/stripe";
import { classSale, easternToday, type PricingSettings } from "@/lib/pricing";
import { untilLabel } from "@/lib/rentals";
import { MEMBERSHIP_INCLUDES, MEMBERSHIP_NAME } from "@/lib/membership";
import { lengthLabel } from "@/components/ClassCard";
import { Icon } from "@/components/Icon";
import { card, muted } from "@/components/ui";
import { LibraryPlayer } from "./LibraryPlayer";
import { VideoOptions } from "./VideoOptions";

/**
 * One video. Members (and anyone who bought or rented it) watch it here. On a free account a video they haven't
 * bought shows a preview: its title, length and description, and the two ways to watch it.
 */
export default async function LibraryClassPage({
  params,
  searchParams,
}: {
  params: Promise<{ classId: string }>;
  searchParams: Promise<{ checkout?: string }>;
}) {
  const [{ classId }, { checkout }] = await Promise.all([params, searchParams]);
  const profile = await requireProfile();
  const supabase = await createServerClient();

  // Back from Stripe's checkout: record it now, without waiting for Stripe's update.
  let bought: string | null = null;
  if (checkout && /^cs_[A-Za-z0-9_]+$/.test(checkout) && stripeReady()) {
    try {
      const done = await fulfillCheckout(checkout);
      if (done.paid && done.userId === profile.id) bought = done.kind;
    } catch (error) {
      console.error("library video: checkout return failed", error instanceof Error ? error.message : error);
    }
  }

  const [{ data: c }, { data: catalog }] = await Promise.all([
    supabase.from("library_classes").select("id, title, url, description, duration_minutes, style").eq("id", classId).maybeSingle(),
    supabase.rpc("library_catalog"),
  ]);
  const listed = (catalog ?? []).find((v) => v.id === classId);
  if (!c && !listed) notFound();
  const member = isStaffRole(profile.role) || ["member", "trainee", "alumni"].includes(profile.level);
  const watchUntil = !member ? (listed?.watch_until ?? null) : null;

  const title = c?.title ?? listed!.title;
  const description = c?.description ?? listed?.description ?? null;
  const meta = [c?.style ?? listed?.style, lengthLabel(c?.duration_minutes ?? listed?.duration_minutes ?? null)].filter(Boolean).join(" · ") || "Class";

  // What it costs on a free account, with any running special.
  let prices: { rent: { price: number; was: number | null; name: string | null } | null; own: { price: number; was: number | null; name: string | null } } | null = null;
  if (!member && stripeReady()) {
    const { data: s } = await supabase.from("payment_settings").select("*").maybeSingle();
    if (s && s.video_cents > 0) {
      const today = easternToday();
      prices = {
        rent: s.video_rental_cents > 0 ? classSale(s.video_rental_cents, s as PricingSettings, today) : null,
        own: classSale(s.video_cents, s as PricingSettings, today),
      };
    }
  }

  const embed = c ? toEmbedUrl("youtube", c.url) : null;
  return (
    <div className="flex flex-col gap-6">
      <Link href="/app/library" className="text-brand underline-offset-4 hover:underline">
        ← Video library
      </Link>
      <div>
        <p className="text-sm font-medium uppercase tracking-wide text-accent">{meta}</p>
        <h1 className="text-2xl font-medium text-brand">{title}</h1>
      </div>
      {bought && (
        <p role="status" className="rounded-xl bg-sand-light p-4 text-teal">
          {bought === "library_rental" ? "Enjoy your class! It's yours to watch for the next 48 hours." : "It's yours to keep. Enjoy your class!"} Thank you for
          supporting the scholarship fund.
        </p>
      )}

      {c ? (
        <>
          {embed && <LibraryPlayer classId={c.id} embed={embed} title={c.title} durationMinutes={c.duration_minutes} />}
          {watchUntil && (
            <p className={`${card} text-sm`}>
              You can watch this until {untilLabel(watchUntil)} (Eastern).
            </p>
          )}
          {description && <p className="whitespace-pre-wrap">{description}</p>}
          <p className="text-ink/70">Move at your own pace. Every shape is an invitation, and rest is always an option.</p>
          <p className="text-sm text-ink/60">After 10 minutes of playing (or most of a shorter class), this class counts toward your practice streak.</p>
          {watchUntil && prices && <VideoOptions id={c.id} rent={prices.rent} own={prices.own} rented />}
        </>
      ) : (
        <>
          <div className="relative flex aspect-video items-center justify-center rounded-2xl bg-sand-light" aria-hidden="true">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-brand">
              <Icon name="lock" className="h-7 w-7" />
            </span>
          </div>
          {description && <p className="whitespace-pre-wrap">{description}</p>}
          {prices ? (
            <VideoOptions id={classId} rent={prices.rent} own={prices.own} />
          ) : (
            <p className={muted}>This video is for members.</p>
          )}
          <section className="flex flex-col gap-2 rounded-2xl bg-brand p-5 text-white">
            <p className="font-medium">
              Or watch every video with the {MEMBERSHIP_NAME}: {MEMBERSHIP_INCLUDES}.
            </p>
            <Link href="/app/membership" className="self-start rounded-full bg-accent px-4 py-2 text-sm font-medium">
              See membership
            </Link>
          </section>
        </>
      )}
    </div>
  );
}
