import { SectionTabs } from "@/components/SectionTabs";
import { requireProfile, isStaffRole } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { ClassCard } from "@/components/ClassCard";
import { card, muted, pageTitle, sectionTitle } from "@/components/ui";
import Link from "next/link";
import { fulfillCheckout } from "@/lib/payments";
import { stripeReady } from "@/lib/stripe";
import { classSale, easternToday, type PricingSettings } from "@/lib/pricing";
import { LockedClass } from "./LockedClass";
import { FavoriteButton } from "./FavoriteButton";
import { MEMBERSHIP_INCLUDES, MEMBERSHIP_NAME } from "@/lib/membership";

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ checkout?: string; favorites?: string }> }) {
  const { checkout, favorites: onlyFavorites } = await searchParams;
  const profile = await requireProfile();
  const supabase = await createServerClient();
  let bought = false;
  if (checkout && /^cs_[A-Za-z0-9_]+$/.test(checkout) && stripeReady()) {
    try {
      const done = await fulfillCheckout(checkout);
      bought = done.paid && done.userId === profile.id;
    } catch (error) {
      console.error("library: checkout return failed", error instanceof Error ? error.message : error);
    }
  }
  // Opening the tab clears its number.
  await supabase.rpc("mark_seen", { p_area: "library" });
  const { data: classes } = await supabase
    .from("library_classes")
    .select("id, title, url, description, duration_minutes, style")
    .eq("published", true)
    .order("created_at", { ascending: false });

  const fullAccess = isStaffRole(profile.role) || ["member", "trainee", "alumni"].includes(profile.level);
  const { data: faves } = await supabase.from("library_favorites").select("class_id").eq("user_id", profile.id);
  const favorite = new Set((faves ?? []).map((f) => f.class_id));
  const showFavorites = Boolean(onlyFavorites) && fullAccess;
  const list = (classes ?? []).filter((c) => !showFavorites || favorite.has(c.id));
  // What isn't unlocked yet, to buy one at a time.
  let locked: { id: string; title: string; duration_minutes: number | null; style: string | null }[] = [];
  let classPrice = 0;
  let sale: { price: number; was: number | null; name: string | null } = { price: 0, was: null, name: null };
  if (!fullAccess) {
    const [catalog, settings] = await Promise.all([
      supabase.rpc("library_catalog"),
      supabase.from("payment_settings").select("*").maybeSingle(),
    ]);
    locked = (catalog.data ?? []).filter((c) => !c.unlocked);
    sale = classSale(settings.data?.video_cents ?? 0, settings.data as PricingSettings | null, easternToday());
    classPrice = sale.price;
  }

  return (
    <div className="flex flex-col gap-5">
      <SectionTabs group="classes" current="/app/library" />
      <div>
        <h1 className={pageTitle}>Video library</h1>
        <p className={muted}>Recorded classes to practice with, any time.</p>
      </div>
      {bought && (
        <p role="status" className="rounded-xl bg-sand-light p-4 text-teal">
          It&rsquo;s yours! Thank you for supporting the scholarship fund.
        </p>
      )}
      {!fullAccess && (
        <p className={`${card} text-sm`}>
          The video library is for members: the {MEMBERSHIP_NAME} ({MEMBERSHIP_INCLUDES}). Or buy any video below to watch as often as you
          like.{" "}
          <Link href="/app/membership" className="font-medium text-brand underline underline-offset-4">
            See membership
          </Link>
        </p>
      )}
      {fullAccess && (
        <nav aria-label="Show" className="flex gap-1 self-start rounded-full bg-sand-light p-1 text-sm">
          {[
            ["/app/library", "All classes", !showFavorites],
            ["/app/library?favorites=1", `Favorites (${favorite.size})`, showFavorites],
          ].map(([href, label, on]) => (
            <Link
              key={String(href)}
              href={String(href)}
              aria-current={on ? "page" : undefined}
              className={`rounded-full px-4 py-2 ${on ? "bg-white font-medium text-brand" : "text-ink/70"}`}
            >
              {label}
            </Link>
          ))}
        </nav>
      )}
      {list.length === 0 ? (
        <p>{showFavorites ? "Tap the heart on any class to keep it here." : "New classes are on their way."}</p>
      ) : (
        // Small cards: 2 across on phones, 3 on tablets, 4 on laptops (the grid widens past the reading column there).
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:-mx-32 lg:grid-cols-4">
          {list.map((c) => (
            <li key={c.id} className="relative">
              <ClassCard c={c} />
              {fullAccess && <FavoriteButton classId={c.id} title={c.title} initial={favorite.has(c.id)} />}
            </li>
          ))}
        </ul>
      )}
      {locked.length > 0 && classPrice > 0 && stripeReady() && (
        <section className="flex flex-col gap-3">
          <h2 className={sectionTitle}>More in the library</h2>
          <ul className="flex flex-col gap-2">
            {locked.map((c) => (
              <LockedClass key={c.id} id={c.id} title={c.title} minutes={c.duration_minutes} style={c.style} price={classPrice} was={sale.was} saleName={sale.name} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
