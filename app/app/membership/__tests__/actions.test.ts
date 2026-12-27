import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
const stripe = vi.hoisted(() => vi.fn());
const ready = vi.hoisted(() => ({ value: true }));
const syncRpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/stripe", () => ({
  stripe,
  stripeReady: () => ready.value,
  syncSecret: () => "s",
  syncClient: () => ({ rpc: syncRpc }),
  StripeError: class extends Error {},
}));
import { useFake } from "@/test/mockServer";
import { openBillingPortal, startMembership } from "@/app/app/membership/actions";

function setup(level = "free", membership: Record<string, unknown> | null = null) {
  return useFake({
    user: { id: "me", email: "ana@example.com" },
    tables: {
      profiles: [{ id: "me", role: "student", level, full_name: "Ana" }],
      payment_settings: [
        {
          id: true,
          membership_monthly_cents: 2500,
          membership_yearly_cents: null,
          teacher_monthly_cents: 2900,
          coach_monthly_cents: 1499,
          coach_yearly_cents: 11900,
          stripe_portal_config: null,
        },
      ],
      memberships: membership ? [{ user_id: "me", ...membership }] : [],
    },
  });
}

beforeEach(() => {
  stripe.mockReset();
  syncRpc.mockReset().mockResolvedValue({ error: null });
  ready.value = true;
});

describe("startMembership", () => {
  it("opens a $25 monthly checkout that says it supports the scholarship", async () => {
    setup();
    stripe.mockImplementation(async (path: string) =>
      path === "customers" ? { id: "cus_new" } : { url: "https://checkout.stripe.com/c/pay/cs_1" },
    );
    expect(await startMembership("month")).toEqual({ ok: true, url: "https://checkout.stripe.com/c/pay/cs_1" });
    const [path, params] = stripe.mock.calls.find((c) => c[0] === "checkout/sessions")!;
    expect(path).toBe("checkout/sessions");
    expect(params).toMatchObject({
      mode: "subscription",
      customer: "cus_new",
      line_items: [{ quantity: 1, price_data: { currency: "usd", unit_amount: 2500, recurring: { interval: "month" } } }],
      metadata: { user_id: "me", kind: "membership" },
      subscription_data: { metadata: { user_id: "me" } },
    });
    expect(params.custom_text.submit.message).toMatch(/scholarship/);
    expect(syncRpc).toHaveBeenCalledWith("stripe_sync_customer", { p_secret: "s", p_user: "me", p_customer: "cus_new" });
  });

  it("opens the $29 Teacher membership for certified teachers only", async () => {
    setup();
    stripe.mockImplementation(async (path: string) => (path === "customers" ? { id: "cus_new" } : { url: "https://checkout.stripe.com/t" }));
    expect(await startMembership("month", "teacher", false)).toEqual({ ok: false, error: "Please confirm you're a certified yoga teacher." });
    expect(await startMembership("month", "teacher", true)).toEqual({ ok: true, url: "https://checkout.stripe.com/t" });
    const [, params] = stripe.mock.calls.find((c) => c[0] === "checkout/sessions")!;
    expect(params).toMatchObject({
      line_items: [{ price_data: { unit_amount: 2900, product_data: { name: "Radiant Soul Teacher Membership" } } }],
      metadata: { plan: "teacher" },
      subscription_data: { metadata: { user_id: "me", plan: "teacher" } },
    });
  });

  it("reuses their Stripe customer", async () => {
    setup("free", { stripe_customer_id: "cus_old", status: null });
    stripe.mockResolvedValue({ url: "https://checkout.stripe.com/x" });
    await startMembership("month");
    expect(stripe.mock.calls.map((c) => c[0])).toEqual(["checkout/sessions"]);
    expect(stripe.mock.calls[0][1].customer).toBe("cus_old");
  });

  it("offers yearly only when you've set a yearly price", async () => {
    setup();
    expect(await startMembership("year")).toEqual({ ok: false, error: "Yearly isn't offered right now." });
  });

  it("says when you're already a member", async () => {
    setup("member", { stripe_customer_id: "cus_old", status: "active" });
    expect(await startMembership("month")).toEqual({ ok: false, error: "You're already a member. Manage it in Settings." });
  });

  it("opens Cue Coach monthly or yearly, returning to the Coach", async () => {
    setup();
    stripe.mockImplementation(async (path: string) => (path === "customers" ? { id: "cus_new" } : { url: "https://checkout.stripe.com/q" }));
    expect(await startMembership("year", "coach")).toEqual({ ok: true, url: "https://checkout.stripe.com/q" });
    const [, params] = stripe.mock.calls.find((c) => c[0] === "checkout/sessions")!;
    expect(params).toMatchObject({
      line_items: [{ price_data: { unit_amount: 11900, recurring: { interval: "year" }, product_data: { name: "Cue Coach by Radiant Soul" } } }],
      metadata: { kind: "membership", plan: "coach" },
      subscription_data: { metadata: { user_id: "me", plan: "coach" } },
    });
    expect(params.success_url).toMatch(/\/app\/coach\?checkout=/);
    expect(params.custom_text.submit.message).toMatch(/Jessica Adkins, LLC/);
  });

  it("points Teacher members and current Cue Coach subscribers the right way", async () => {
    setup("member", { stripe_customer_id: "cus_old", status: "active", plan: "teacher" });
    expect(await startMembership("month", "coach")).toEqual({ ok: false, error: "Your Teacher membership already includes the Cue Coach." });
    setup("free", { stripe_customer_id: "cus_old", status: "active", plan: "coach" });
    expect(await startMembership("month", "coach")).toEqual({ ok: false, error: "You already have Cue Coach. Manage it in Settings." });
  });

  it("says when payments aren't set up", async () => {
    setup();
    ready.value = false;
    expect(await startMembership("month")).toEqual({ ok: false, error: "Payments aren't set up yet. Please check back soon." });
  });
});

describe("openBillingPortal", () => {
  it("opens Stripe's page to manage or cancel", async () => {
    setup("member", { stripe_customer_id: "cus_old", status: "active" });
    stripe.mockResolvedValue({ url: "https://billing.stripe.com/p/session/x" });
    expect(await openBillingPortal()).toEqual({ ok: true, url: "https://billing.stripe.com/p/session/x" });
    expect(stripe.mock.calls[0][0]).toBe("billing_portal/sessions");
    expect(stripe.mock.calls[0][1]).toMatchObject({ customer: "cus_old" });
  });
  it("needs a membership first", async () => {
    setup();
    expect(await openBillingPortal()).toEqual({ ok: false, error: "There's no membership to manage yet." });
  });
});
