"use server";

import { createServerClient } from "@/lib/supabase/server";
import { stripe, stripeReady } from "@/lib/stripe";
import { customerFor } from "@/lib/payments";
import { chosenAmount, dollars, listPrice } from "@/lib/stripe-form";
import { siteUrl } from "@/lib/site";
import { classSale, easternToday, type PricingSettings } from "@/lib/pricing";
import { classesIncluded } from "@/lib/levels";
import { limitMessage } from "@/lib/free-classes";
import { revalidatePath } from "next/cache";

type Result = { ok: true; url: string } | { ok: false; error: string };
const SCHOLARSHIP = "Every class you buy supports the Radiant Soul scholarship fund. Thank you.";
const NOT_READY: Result = { ok: false, error: "Payments aren't set up yet. Please check back soon." };

async function checkout(p: {
  name: string;
  description?: string;
  amount: number;
  list: number;
  kind: string;
  itemId: string;
  attendance?: string;
  returnPath: string;
}): Promise<Result> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };
  try {
    const customer = await customerFor(supabase, user);
    const session = await stripe<{ url: string }>("checkout/sessions", {
      mode: "payment",
      customer,
      line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: p.amount, product_data: { name: p.name, description: p.description } } }],
      metadata: { user_id: user.id, kind: p.kind, item_id: p.itemId, attendance: p.attendance, list_cents: String(p.list) },
      payment_intent_data: { metadata: { user_id: user.id, kind: p.kind, item_id: p.itemId } },
      custom_text: { submit: { message: SCHOLARSHIP } },
      success_url: `${siteUrl()}${p.returnPath}?checkout={CHECKOUT_SESSION_ID}`,
      cancel_url: `${siteUrl()}${p.returnPath}`,
    });
    return { ok: true, url: session.url };
  } catch (error) {
    console.error("class checkout failed", error instanceof Error ? error.message : error);
    return { ok: false, error: "We couldn't open checkout. Please try again in a minute." };
  }
}

/** Buy one live class or workshop, live stream or in person, at the price or more toward the scholarship. */
export async function buyLiveClass(classId: string, attendance: "live_stream" | "in_person", amountCents: number): Promise<Result> {
  if (!stripeReady()) return NOT_READY;
  const supabase = await createServerClient();
  const me = await signedIn(supabase);
  if (me && classesIncluded(me)) return { ok: false, error: "This one is included for you. No need to pay." };
  const [{ data: cls }, { data: settings }] = await Promise.all([
    supabase.from("live_classes").select("id, title, kind, price_cents, in_person, starts_at").eq("id", classId).eq("published", true).maybeSingle(),
    supabase.from("payment_settings").select("*").maybeSingle(),
  ]);
  if (!cls || !settings) return { ok: false, error: "We couldn't find that class." };
  if (attendance !== "live_stream" && attendance !== "in_person") return { ok: false, error: "Please choose in person or live stream." };
  if (attendance === "in_person" && !cls.in_person) return { ok: false, error: "This one is live stream only." };
  const list = classSale(listPrice(cls, settings), settings as PricingSettings, easternToday()).price;
  const amount = chosenAmount(Number(amountCents), list);
  if (amount === null) return { ok: false, error: `Please choose ${dollars(list)} or more.` };
  return checkout({
    name: cls.title,
    description: attendance === "in_person" ? "In person" : "Live stream, with the recording afterward",
    amount,
    list,
    kind: cls.kind === "workshop" ? "workshop" : "class",
    itemId: cls.id,
    attendance,
    returnPath: "/app/classes",
  });
}

type Client = Awaited<ReturnType<typeof createServerClient>>;

async function signedIn(supabase: Client) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("id, level, role").eq("id", user.id).maybeSingle();
  return data;
}

type Done = { ok: true } | { ok: false; error: string };

/** Members, trainees and staff save any in-person spot; free accounts save spots in free classes, up to the monthly limit. */
export async function reserveSpot(classId: string): Promise<Done> {
  const supabase = await createServerClient();
  const me = await signedIn(supabase);
  if (!me) return { ok: false, error: "Please sign in again." };
  const { data: cls } = await supabase
    .from("live_classes")
    .select("id, in_person, access, starts_at")
    .eq("id", classId)
    .eq("published", true)
    .maybeSingle();
  if (!cls) return { ok: false, error: "We couldn't find that class." };
  // Free community classes are open to everyone, up to the monthly limit; other classes come with membership or teacher training.
  if (cls.access !== "free" && !classesIncluded(me)) return { ok: false, error: "In-person spots are included with membership or teacher training." };
  if (!cls.in_person) return { ok: false, error: "This one is live stream only." };
  if (cls.access === "free" && !classesIncluded(me)) {
    const { data: status, error: claimError } = await supabase.rpc("claim_free_class", { p_class: cls.id });
    if (claimError) {
      console.error("free class claim failed", claimError.code, claimError.message);
      return { ok: false, error: "We couldn't save your spot. Please try again." };
    }
    if (status === "limit") {
      const { data: settings } = await supabase.from("payment_settings").select("free_classes_per_month").maybeSingle();
      return { ok: false, error: `${limitMessage(settings?.free_classes_per_month ?? null, cls.starts_at)} Join this one with the membership, or pay for the class.` };
    }
  }
  const { error } = await supabase.from("class_reservations").insert({ class_id: cls.id, user_id: me.id });
  if (error && error.code !== "23505") {
    console.error("reserveSpot failed", error.code, error.message);
    return { ok: false, error: "We couldn't save your spot. Please try again." };
  }
  revalidatePath("/app/classes");
  return { ok: true };
}

/** Give an in-person spot back. */
export async function giveBackSpot(classId: string): Promise<Done> {
  const supabase = await createServerClient();
  const me = await signedIn(supabase);
  if (!me) return { ok: false, error: "Please sign in again." };
  const { error } = await supabase.from("class_reservations").delete().eq("class_id", classId).eq("user_id", me.id);
  if (error) return { ok: false, error: "We couldn't give your spot back. Please try again." };
  // A free class given back before it starts doesn't count toward the month.
  if (!classesIncluded(me)) {
    const { error: releaseError } = await supabase.rpc("release_free_class", { p_class: classId });
    if (releaseError) console.error("free class release failed", releaseError.code, releaseError.message);
  }
  revalidatePath("/app/classes");
  return { ok: true };
}

/** Buy one video from the class library, for people who aren't members: watch it for 48 hours, or keep it. */
export async function buyLibraryClass(libraryId: string, amountCents: number, option: "own" | "rent" = "own"): Promise<Result> {
  if (!stripeReady()) return NOT_READY;
  const supabase = await createServerClient();
  const [{ data: catalog }, { data: settings }] = await Promise.all([
    supabase.rpc("library_catalog"),
    supabase.from("payment_settings").select("*").maybeSingle(),
  ]);
  const video = (catalog ?? []).find((v) => v.id === libraryId);
  if (!video || !settings) return { ok: false, error: "We couldn't find that class." };
  const rent = option === "rent";
  const list = classSale(rent ? settings.video_rental_cents : settings.video_cents, settings as PricingSettings, easternToday()).price;
  const amount = chosenAmount(Number(amountCents), list);
  if (amount === null) return { ok: false, error: `Please choose ${dollars(list)} or more.` };
  return checkout({
    name: video.title,
    description: rent ? "Watch this class video as often as you like for 48 hours" : "Keep this class video: watch it as often as you like, for good",
    amount,
    list,
    kind: rent ? "library_rental" : "library",
    itemId: video.id,
    returnPath: `/app/library/${video.id}`,
  });
}
