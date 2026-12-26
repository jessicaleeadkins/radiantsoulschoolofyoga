import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
const stripe = vi.hoisted(() => vi.fn());
vi.mock("@/lib/stripe", () => ({
  stripe,
  stripeReady: () => true,
  syncSecret: () => "s",
  syncClient: () => ({ rpc: vi.fn().mockResolvedValue({ error: null }) }),
  StripeError: class extends Error {},
}));
import { useFake } from "@/test/mockServer";
import { buyLibraryClass, buyLiveClass, giveBackSpot, reserveSpot } from "@/app/app/classes/actions";

const FLOW = "11111111-1111-4111-8111-111111111111";
const WORKSHOP = "22222222-2222-4222-8222-222222222222";
const YIN = "33333333-3333-4333-8333-333333333333";

function setup(rpc: Record<string, () => unknown> = {}) {
  return useFake({
    user: { id: "me", email: "ana@example.com" },
    tables: {
      profiles: [{ id: "me", role: "student", level: "free", full_name: "Ana" }],
      payment_settings: [{ id: true, class_cents: 1200, workshop_cents: 3500, video_cents: 2000, video_rental_cents: 1200 }],
      memberships: [{ user_id: "me", stripe_customer_id: "cus_1", status: null }],
      live_classes: [
        { id: FLOW, title: "Slow flow", kind: "class", price_cents: null, in_person: true, published: true, starts_at: "2099-01-01T15:00:00Z" },
        { id: WORKSHOP, title: "Backbends", kind: "workshop", price_cents: null, in_person: false, published: true, starts_at: "2099-01-02T15:00:00Z" },
      ],
    },
    rpc: { library_catalog: () => [{ id: YIN, title: "Yin", unlocked: false }], ...rpc },
  });
}

beforeEach(() => {
  stripe.mockReset();
  stripe.mockResolvedValue({ url: "https://checkout.stripe.com/c/pay/cs_x" });
});

describe("buyLiveClass", () => {
  it("opens checkout for a class, paying it forward", async () => {
    setup();
    expect(await buyLiveClass(FLOW, "in_person", 1700)).toEqual({ ok: true, url: "https://checkout.stripe.com/c/pay/cs_x" });
    const params = stripe.mock.calls[0][1];
    expect(params).toMatchObject({
      mode: "payment",
      customer: "cus_1",
      line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: 1700 } }],
      metadata: { user_id: "me", kind: "class", item_id: FLOW, attendance: "in_person", list_cents: "1200" },
    });
    expect(params.custom_text.submit.message).toMatch(/scholarship/);
  });
  it("charges the workshop price", async () => {
    setup();
    await buyLiveClass(WORKSHOP, "live_stream", 3500);
    expect(stripe.mock.calls[0][1].metadata).toMatchObject({ kind: "workshop", list_cents: "3500" });
  });
  it("won't take less than the price", async () => {
    setup();
    expect(await buyLiveClass(FLOW, "live_stream", 1000)).toEqual({ ok: false, error: "Please choose $12 or more." });
  });
  it("takes a running special's percent off, and that becomes the least they can pay", async () => {
    const f = setup();
    Object.assign(f.tables.payment_settings[0], { special_on: true, special_name: "Spring special", special_percent: 25, special_classes: true, special_until: null });
    expect(await buyLiveClass(FLOW, "live_stream", 800)).toEqual({ ok: false, error: "Please choose $9 or more." });
    await buyLiveClass(FLOW, "live_stream", 900);
    expect(stripe.mock.calls[0][1].metadata).toMatchObject({ list_cents: "900" });
  });
  it("only sells in-person spots when the class is in person", async () => {
    setup();
    expect(await buyLiveClass(WORKSHOP, "in_person", 3500)).toEqual({ ok: false, error: "This one is live stream only." });
  });
});

describe("buyLibraryClass", () => {
  it("rents a video for 48 hours at the rental price", async () => {
    setup();
    expect(await buyLibraryClass(YIN, 1000, "rent")).toEqual({ ok: false, error: "Please choose $12 or more." });
    expect((await buyLibraryClass(YIN, 1200, "rent")).ok).toBe(true);
    expect(stripe.mock.calls[0][1].metadata).toMatchObject({ kind: "library_rental", item_id: YIN, list_cents: "1200" });
  });

  it("sells a library video at the video price, not the class price", async () => {
    setup();
    expect(await buyLibraryClass(YIN, 1200)).toEqual({ ok: false, error: "Please choose $20 or more." });
    expect((await buyLibraryClass(YIN, 2000)).ok).toBe(true);
    expect(stripe.mock.calls[0][1].metadata).toMatchObject({ kind: "library", item_id: YIN, list_cents: "2000" });
  });
  it("puts library videos on special too", async () => {
    const f = setup();
    Object.assign(f.tables.payment_settings[0], { special_on: true, special_percent: 50, special_classes: true });
    await buyLibraryClass(YIN, 1000);
    expect(stripe.mock.calls[0][1].metadata).toMatchObject({ list_cents: "1000" });
  });
});

describe("members and trainees", () => {
  function memberSetup(level = "member") {
    const f = setup();
    f.tables.profiles[0].level = level;
    return f;
  }
  it("don't pay for live classes or workshops", async () => {
    memberSetup("trainee");
    expect(await buyLiveClass(WORKSHOP, "live_stream", 3500)).toEqual({ ok: false, error: "This one is included for you. No need to pay." });
    expect(stripe).not.toHaveBeenCalled();
  });
  it("reserve an in-person spot for free", async () => {
    const f = memberSetup();
    expect(await reserveSpot(FLOW)).toEqual({ ok: true });
    expect(f.calls.insert[0]).toMatchObject({ table: "class_reservations", row: { class_id: FLOW, user_id: "me" } });
    expect(await giveBackSpot(FLOW)).toEqual({ ok: true });
    expect(f.calls.delete[0]).toMatchObject({ table: "class_reservations", filters: [["class_id", FLOW], ["user_id", "me"]] });
  });
  it("only where the class is held in person, and not for free accounts", async () => {
    memberSetup();
    expect(await reserveSpot(WORKSHOP)).toEqual({ ok: false, error: "This one is live stream only." });
    setup();
    expect(await reserveSpot(FLOW)).toEqual({ ok: false, error: "In-person spots are included with membership or teacher training." });
  });
});

describe("free community classes on a free account", () => {
  function freeSetup(status: string) {
    const f = setup({ claim_free_class: () => status });
    f.tables.live_classes[0].access = "free";
    f.tables.payment_settings[0].free_classes_per_month = 5;
    return f;
  }
  it("take one of the month's free classes when saving a spot, and give it back", async () => {
    const f = freeSetup("claimed");
    expect(await reserveSpot(FLOW)).toEqual({ ok: true });
    expect(f.calls.rpc[0]).toEqual({ fn: "claim_free_class", args: { p_class: FLOW } });
    expect(f.calls.insert[0]).toMatchObject({ table: "class_reservations", row: { class_id: FLOW, user_id: "me" } });
    expect(await giveBackSpot(FLOW)).toEqual({ ok: true });
    expect(f.calls.rpc[1]).toEqual({ fn: "release_free_class", args: { p_class: FLOW } });
  });
  it("say so once the month's free classes are used", async () => {
    const f = freeSetup("limit");
    expect(await reserveSpot(FLOW)).toEqual({
      ok: false,
      error: "You've used your 5 free classes for January. Join this one with the membership, or pay for the class.",
    });
    expect(f.calls.insert).toEqual([]);
  });
});
