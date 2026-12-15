import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
const stripe = vi.hoisted(() => vi.fn());
vi.mock("@/lib/stripe", () => ({ stripe, stripeReady: () => true, StripeError: class extends Error {} }));
import { useFake } from "@/test/mockServer";
import { finishStripeSetup, savePrices } from "@/app/teach/payments/actions";

function setup(role: "admin" | "teacher" = "admin", settings: Record<string, unknown> = {}) {
  return useFake({
    user: { id: "me" },
    tables: { profiles: [{ id: "me", role }], payment_settings: [{ id: true, stripe_webhook_id: null, stripe_portal_config: null, ...settings }] },
  });
}

beforeEach(() => stripe.mockReset());

describe("savePrices", () => {
  it("saves prices typed in dollars", async () => {
    const f = setup();
    expect(
      await savePrices({
        membershipMonthly: "25",
        membershipYearly: "",
        classPrice: "12",
        workshopPrice: "35",
        ytt200Full: "$2,800",
        ytt200Deposit: "500",
        ytt200Months: "6",
        ytt300Full: "",
        ytt300Deposit: "",
        ytt300Months: "",
      }),
    ).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({
      table: "payment_settings",
      values: {
        membership_monthly_cents: 2500,
        membership_yearly_cents: null,
        class_cents: 1200,
        workshop_cents: 3500,
        ytt200_full_cents: 280000,
        ytt200_deposit_cents: 50000,
        ytt200_plan_months: 6,
        ytt300_full_cents: null,
      },
    });
  });
  it("needs a monthly membership price", async () => {
    setup();
    expect(await savePrices({ membershipMonthly: "", classPrice: "12", workshopPrice: "35" })).toEqual({
      ok: false,
      error: "Please set the monthly membership price.",
    });
  });
  it("keeps the deposit below the full price", async () => {
    setup();
    expect(await savePrices({ membershipMonthly: "25", classPrice: "12", workshopPrice: "35", ytt200Full: "500", ytt200Deposit: "600" })).toEqual({
      ok: false,
      error: "The 200HR deposit should be less than the full price.",
    });
  });
  it("is for admins", async () => {
    setup("teacher");
    expect(await savePrices({ membershipMonthly: "25" })).toEqual({ ok: false, error: "Only admins can do that." });
  });
});

describe("finishStripeSetup", () => {
  it("connects Stripe's updates and the billing page, once", async () => {
    const f = setup();
    stripe.mockImplementation(async (path: string) => (path === "webhook_endpoints" ? { id: "we_1" } : { id: "bpc_1" }));
    expect(await finishStripeSetup()).toEqual({ ok: true });
    expect(stripe.mock.calls.map((c) => c[0])).toEqual(["webhook_endpoints", "billing_portal/configurations"]);
    expect(stripe.mock.calls[0][1].enabled_events).toContain("checkout.session.completed");
    expect(f.tables.payment_settings[0]).toMatchObject({ stripe_webhook_id: "we_1", stripe_portal_config: "bpc_1" });
  });
  it("does nothing when it's already done", async () => {
    setup("admin", { stripe_webhook_id: "we_1", stripe_portal_config: "bpc_1" });
    expect(await finishStripeSetup()).toEqual({ ok: true });
    expect(stripe).not.toHaveBeenCalled();
  });
});
