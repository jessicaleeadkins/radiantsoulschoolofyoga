"use server";

import { createServerClient } from "@/lib/supabase/server";
import { stripe, stripeReady } from "@/lib/stripe";
import { customerFor } from "@/lib/payments";
import { chosenAmount, dollars, listPrice } from "@/lib/stripe-form";
import { siteUrl } from "@/lib/site";
import { classSale, easternToday, type PricingSettings } from "@/lib/pricing";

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

/** Buy one video from the class library, for people who aren't members. */
export async function buyLibraryClass(libraryId: string, amountCents: number): Promise<Result> {
  if (!stripeReady()) return NOT_READY;
  const supabase = await createServerClient();
  const [{ data: catalog }, { data: settings }] = await Promise.all([
    supabase.rpc("library_catalog"),
    supabase.from("payment_settings").select("*").maybeSingle(),
  ]);
  const video = (catalog ?? []).find((v) => v.id === libraryId);
  if (!video || !settings) return { ok: false, error: "We couldn't find that class." };
  const list = classSale(settings.class_cents, settings as PricingSettings, easternToday()).price;
  const amount = chosenAmount(Number(amountCents), list);
  if (amount === null) return { ok: false, error: `Please choose ${dollars(list)} or more.` };
  return checkout({ name: video.title, description: "On-demand class", amount, list, kind: "library", itemId: video.id, returnPath: "/app/library" });
}
