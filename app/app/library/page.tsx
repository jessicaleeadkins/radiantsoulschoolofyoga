import { SectionTabs } from "@/components/SectionTabs";
import { requireProfile, isStaffRole } from "@/lib/auth";
import { createServerClient } from "@/lib/supabase/server";
import { ClassCard } from "@/components/ClassCard";
import { card, muted, pageTitle } from "@/components/ui";
import Link from "next/link";
import { fulfillCheckout } from "@/lib/payments";
import { stripeReady } from "@/lib/stripe";
import { classSale, easternToday, type PricingSettings } from "@/lib/pricing";
import { untilLabel } from "@/lib/rentals";
import { dollars } from "@/lib/stripe-form";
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
  // A free account sees every video in the library; the ones it hasn't bought are locked, and open a preview.
  const urlFor = new Map((classes ?? []).map((c) => [c.id, c.url]));
  let catalog: { id: string; title: string; description: string | null; duration_minutes: number | null; style: string | null; created_at: string; access: string; unlocked: boolean; watch_until: string | null }[] = [];
  let prices: { rent: number; own: number } | null = null;
  if (!fullAccess) {
    const [cat, settings] = await Promise.all([supabase.rpc("library_catalog"), supabase.from("payment_settings").select("*").maybeSingle()]);
    // Free videos first, then newest first.
    catalog = [...(cat.data ?? [])].sort((a, b) => Number(b.access === "free") - Number(a.access === "free") || (a.created_at < b.created_at ? 1 : -1));
    const s = settings.data as PricingSettings | null;
    if (settings.data) {
      prices = {
        rent: classSale(settings.data.video_rental_cents, s, easternToday()).price,
        own: classSale(settings.data.video_cents, s, easternToday()).price,
      };
    }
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
          The video library is for members: the {MEMBERSHIP_NAME} ({MEMBERSHIP_INCLUDES}).
          {" "}Videos marked Free are yours to watch with your account.
          {prices ? ` Tap any other video to watch it for 48 hours (${dollars(prices.rent)}) or keep it (${dollars(prices.own)}).` : ""}{" "}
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
      {!fullAccess ? (
        catalog.length === 0 ? (
          <p>New classes are on their way.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:-mx-32 lg:grid-cols-4">
            {catalog.map((c) => (
              <li key={c.id}>
                <ClassCard
                  c={{ ...c, url: c.unlocked ? (urlFor.get(c.id) ?? null) : null }}
                  locked={!c.unlocked}
                  badge={c.watch_until ? `Until ${untilLabel(c.watch_until)}` : c.access === "free" ? "Free" : c.unlocked ? "Yours" : null}
                />
              </li>
            ))}
          </ul>
        )
      ) : list.length === 0 ? (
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
    </div>
  );
}
