import { vi } from "vitest";
vi.mock("@/lib/supabase/server", async () => (await import("@/test/mockServer")).serverMock());
vi.mock("next/cache", async () => (await import("@/test/mockServer")).cacheMock());
const stripe = vi.hoisted(() => vi.fn());
const testMode = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/stripe", () => ({ stripe, stripeReady: () => true, stripeTestMode: () => testMode.on, StripeError: class extends Error {} }));
import { useFake } from "@/test/mockServer";
import { finishStripeSetup, savePrices } from "@/app/teach/payments/actions";

function setup(role: "admin" | "teacher" = "admin", settings: Record<string, unknown> = {}) {
  return useFake({
    user: { id: "me" },
    tables: { profiles: [{ id: "me", role }], payment_settings: [{ id: true, stripe_webhook_id: null, stripe_portal_config: null, ...settings }] },
  });
}

beforeEach(() => {
  stripe.mockReset();
  testMode.on = true;
});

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
  it("saves how many free classes free accounts get a month, or no limit", async () => {
    const f = setup();
    expect(await savePrices({ membershipMonthly: "25", classPrice: "12", workshopPrice: "35", freeClassesPerMonth: "5" })).toEqual({ ok: true });
    expect(f.calls.update[0]).toMatchObject({ values: { free_classes_per_month: 5 } });
    expect(await savePrices({ membershipMonthly: "25", classPrice: "12", workshopPrice: "35", freeClassesPerMonth: "" })).toEqual({ ok: true });
    expect(f.calls.update[1]).toMatchObject({ values: { free_classes_per_month: null } });
    expect(await savePrices({ membershipMonthly: "25", classPrice: "12", workshopPrice: "35", freeClassesPerMonth: "2.5" })).toEqual({
      ok: false,
      error: "Please set the free classes a month from 0 to 100, or leave it empty for no limit.",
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
  const BASE = { membershipMonthly: "25", classPrice: "12", workshopPrice: "35", ytt200Full: "3000" };
  it("saves the pay-in-full discount, the early bird and a special", async () => {
    const f = setup();
    expect(
      await savePrices({
        ...BASE,
        ytt200PifOff: "200",
        ytt200EarlyOn: "on",
        ytt200EarlyOff: "300",
        ytt200EarlyUntil: "2027-01-31",
        specialOn: "on",
        specialName: " Winter special ",
        specialPercent: "15",
        specialUntil: "",
        specialTuition: "on",
      }),
    ).toEqual({ ok: true });
    expect(f.calls.update[0].values).toMatchObject({
      ytt200_pif_off_cents: 20000,
      ytt200_early_on: true,
      ytt200_early_off_cents: 30000,
      ytt200_early_until: "2027-01-31",
      ytt300_early_on: false,
      special_on: true,
      special_name: "Winter special",
      special_percent: 15,
      special_until: null,
      special_tuition: true,
      special_classes: false,
    });
  });
  it("keeps offers that are switched off, ready to turn back on", async () => {
    const f = setup();
    expect(await savePrices({ ...BASE, ytt200EarlyOff: "300", ytt200EarlyUntil: "2027-01-31", specialPercent: "15" })).toEqual({ ok: true });
    expect(f.calls.update[0].values).toMatchObject({ ytt200_early_on: false, ytt200_early_off_cents: 30000, special_on: false, special_percent: 15 });
  });
  it("needs an amount and a last day for an early bird that's on", async () => {
    setup();
    expect(await savePrices({ ...BASE, ytt200EarlyOn: "on", ytt200EarlyOff: "300" })).toEqual({
      ok: false,
      error: "Please set the 200HR early bird's amount off and last day.",
    });
  });
  it("keeps discounts below the full price", async () => {
    setup();
    expect(await savePrices({ ...BASE, ytt200PifOff: "3000" })).toEqual({ ok: false, error: "The 200HR discounts should be less than the full price." });
  });
  it("needs a percent between 1 and 90 and something to apply to for a special that's on", async () => {
    setup();
    expect(await savePrices({ ...BASE, specialOn: "on", specialPercent: "95", specialTuition: "on" })).toEqual({
      ok: false,
      error: "Please set the special's percent off, from 1 to 90.",
    });
    expect(await savePrices({ ...BASE, specialOn: "on", specialPercent: "10" })).toEqual({
      ok: false,
      error: "Please choose what the special applies to.",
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
    expect(f.tables.payment_settings[0]).toMatchObject({ stripe_webhook_id: "we_1", stripe_portal_config: "bpc_1", stripe_mode: "test" });
  });
  it("keeps what's already set up in this mode", async () => {
    const f = setup("admin", { stripe_webhook_id: "we_1", stripe_portal_config: "bpc_1" });
    stripe.mockResolvedValue({ id: "found", features: { subscription_cancel: { cancellation_reason: { enabled: true } } } });
    expect(await finishStripeSetup()).toEqual({ ok: true });
    expect(stripe.mock.calls.map((c) => [c[0], c[2]])).toEqual([
      ["webhook_endpoints/we_1", "GET"],
      ["billing_portal/configurations/bpc_1", "GET"],
      ["billing_portal/configurations/bpc_1", "GET"],
    ]);
    expect(f.tables.payment_settings[0]).toMatchObject({ stripe_webhook_id: "we_1", stripe_mode: "test" });
  });
  it("sets up again in the live account after switching to a live key", async () => {
    testMode.on = false;
    const f = setup("admin", { stripe_webhook_id: "we_test", stripe_portal_config: "bpc_test", stripe_mode: "test" });
    stripe.mockImplementation(async (path: string, _p: unknown, method?: string) => {
      if (method === "GET") throw new Error("No such object");
      return path === "webhook_endpoints" ? { id: "we_live" } : { id: "bpc_live" };
    });
    expect(await finishStripeSetup()).toEqual({ ok: true });
    expect(f.tables.payment_settings[0]).toMatchObject({ stripe_webhook_id: "we_live", stripe_portal_config: "bpc_live", stripe_mode: "live" });
  });
});
