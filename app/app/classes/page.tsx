import { SectionTabs } from "@/components/SectionTabs";
import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { classTimeLabel, isPast } from "@/lib/live";
import { fulfillCheckout } from "@/lib/payments";
import { stripeReady } from "@/lib/stripe";
import { dollars, listPrice } from "@/lib/stripe-form";
import { classSale, easternToday, type PricingSettings } from "@/lib/pricing";
import { BuyPanel } from "@/components/BuyPanel";
import { buyLiveClass } from "./actions";
import { SpotButton } from "./SpotButton";
import { PracticeCard } from "@/components/PracticeCard";
import { classesIncluded } from "@/lib/levels";
import { MEMBERSHIP_INCLUDES, MEMBERSHIP_NAME } from "@/lib/membership";
import { card, mainButton } from "@/components/ui";
import { freeState, limitMessage, NO_FREE_CLASSES, readFreeClasses, usageLine } from "@/lib/free-classes";

export default async function LiveClassesPage({ searchParams }: { searchParams: Promise<{ checkout?: string; limit?: string }> }) {
  const { checkout, limit } = await searchParams;
  const profile = await requireProfile();
  const supabase = await createServerClient();

  // Back from Stripe: record the purchase now, without waiting for Stripe's update.
  let bought = false;
  if (checkout && /^cs_[A-Za-z0-9_]+$/.test(checkout) && stripeReady()) {
    try {
      const done = await fulfillCheckout(checkout);
      bought = done.paid && done.userId === profile.id;
    } catch (error) {
      console.error("classes: checkout return failed", error instanceof Error ? error.message : error);
    }
  }

  const since = new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString();
  const included = classesIncluded(profile);
  const [{ data: classes }, { data: links }, { data: settings }, { data: mine }, { data: reserved }, { data: freeRaw }] = await Promise.all([
    supabase
      .from("live_classes")
      .select("id, title, description, starts_at, duration_minutes, access, kind, price_cents, in_person, location")
      .eq("published", true)
      .gte("starts_at", since)
      .order("starts_at")
      .limit(30),
    // Row-level security returns only the links this person may use.
    supabase.from("live_class_links").select("class_id, join_url"),
    supabase.from("payment_settings").select("*").maybeSingle(),
    supabase.from("purchases").select("item_id, attendance").eq("user_id", profile.id),
    supabase.from("class_reservations").select("class_id").eq("user_id", profile.id),
    included ? Promise.resolve({ data: null }) : supabase.rpc("my_free_classes"),
  ]);
  const free = included ? NO_FREE_CLASSES : readFreeClasses(freeRaw);
  const freeUsage = included ? null : usageLine(free);
  const spots = new Map((mine ?? []).map((p) => [p.item_id, p.attendance]));
  const freeSpots = new Set((reserved ?? []).map((r) => r.class_id));
  const canSell = stripeReady() && Boolean(settings);
  const linkFor = new Map((links ?? []).map((l) => [l.class_id, l.join_url]));
  const now = new Date();
  const today = easternToday(now);
  const upcoming = (classes ?? []).filter((c) => !isPast(c.starts_at, c.duration_minutes, now));

  return (
    <div className="flex flex-col gap-6">
      <SectionTabs group="classes" current="/app/classes" />
      <div>
        <h1 className="text-2xl font-medium text-brand">Live Classes</h1>
        <p className="text-ink/70">
          All times are Eastern.
          {included ? " Live classes and workshops are included for you, live stream or in person." : ""}
        </p>
      </div>
      {included && <PracticeCard />}
      {!included && (
        <p className={`${card} text-sm`}>
          {freeUsage ? `${freeUsage} ` : ""}Pay per class below, or join the {MEMBERSHIP_NAME} for {MEMBERSHIP_INCLUDES}.{" "}
          <Link href="/app/membership" className="font-medium text-brand underline underline-offset-4">
            See membership
          </Link>
        </p>
      )}
      {bought && (
        <p role="status" className="rounded-xl bg-sand-light p-4 text-teal">
          You&rsquo;re in! Thank you for supporting the scholarship fund. Your class is below.
        </p>
      )}
      {upcoming.length === 0 ? (
        <p>No live classes on the schedule right now. Check back soon.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {upcoming.map((c) => {
            const url = linkFor.get(c.id);
            const sale = classSale(settings ? listPrice(c, settings) : 0, settings as PricingSettings | null, today);
            const list = sale.price;
            const spot = spots.get(c.id);
            // Free community classes for free accounts: open until this month's free classes are used.
            const freeClass = !included && c.access === "free";
            const overLimit = freeClass && !spot && freeState(c.id, c.starts_at, free) === "limit";
            const hasStream = Boolean(url) || free.streams.includes(c.id);
            return (
              <li key={c.id} id={`class-${c.id}`} className={`${card} flex flex-col gap-3`}>
                <div>
                  <p className="text-sm font-medium text-accent">
                    {classTimeLabel(c.starts_at)} · {c.duration_minutes} min
                    {c.kind === "workshop" ? " · Workshop" : ""}
                    {c.access === "free" ? " · Free community class" : ""}
                    {c.in_person ? " · In person or live stream" : ""}
                  </p>
                  <h2 className="text-lg font-medium text-brand">{c.title}</h2>
                  {c.description && <p className="mt-1 whitespace-pre-line">{c.description}</p>}
                  {c.in_person && c.location && <p className="mt-1 text-sm text-ink/70">In person at {c.location}</p>}
                </div>
                {spot === "in_person" && <p className="font-medium text-teal">You have a spot in person. See you there!</p>}
                {url || (freeClass && hasStream && !overLimit) ? (
                  <a href={`/app/classes/${c.id}/join`} className={`${mainButton} self-start`}>
                    Join live stream
                  </a>
                ) : null}
                {overLimit ? (
                  <div className="flex flex-col gap-3">
                    <p role={limit === c.id ? "alert" : undefined} className="text-ink/80">
                      {limitMessage(free.cap, c.starts_at)} Join this one with the membership, or pay for the class.{" "}
                      <Link href="/app/membership" className="font-medium text-brand underline underline-offset-4">
                        See membership
                      </Link>
                    </p>
                    {canSell && (
                      <BuyPanel
                        list={list}
                        was={sale.was}
                        saleName={sale.name}
                        liveStream={hasStream}
                        inPerson={c.in_person}
                        buy={buyLiveClass.bind(null, c.id)}
                      />
                    )}
                  </div>
                ) : included || c.access === "free" ? (
                  c.in_person && spot !== "in_person" ? <SpotButton classId={c.id} reserved={freeSpots.has(c.id)} /> : null
                ) : canSell && !spot && (!url || c.in_person) ? (
                  <BuyPanel
                    list={list}
                    was={sale.was}
                    saleName={sale.name}
                    liveStream={!url}
                    inPerson={c.in_person}
                    buy={buyLiveClass.bind(null, c.id)}
                  />
                ) : !url && !spot ? (
                  <p className="text-ink/80">
                    {c.kind === "workshop" ? `This workshop is ${dollars(list)}, or included with membership.` : "This class is included with membership."}{" "}
                    <Link href="/app/membership" className="font-medium text-brand underline underline-offset-4">
                      See membership
                    </Link>
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
