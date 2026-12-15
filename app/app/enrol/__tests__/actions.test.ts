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
import { payEnrolment, requestEnrolment } from "@/app/app/enrol/actions";

const FALL = "11111111-1111-4111-8111-111111111111";
const ENROL = "22222222-2222-4222-8222-222222222222";
const PRICES = { id: true, ytt200_full_cents: 280000, ytt200_deposit_cents: 50000, ytt200_plan_months: 6, ytt300_full_cents: null, ytt300_deposit_cents: null, ytt300_plan_months: null };

function setup(enrolment: Record<string, unknown> | null = null, level = "member") {
  return useFake({
    user: { id: "me", email: "ana@example.com" },
    tables: {
      profiles: [{ id: "me", role: "student", level, program: null, full_name: "Ana" }],
      payment_settings: [{ ...PRICES }],
      cohorts: [{ id: FALL, program: "200HR", name: "Radiance Fall" }],
      memberships: [{ user_id: "me", stripe_customer_id: "cus_1" }],
      enrolments: enrolment ? [{ id: ENROL, user_id: "me", program: "200HR", cohort_id: FALL, paid_cents: 0, ...enrolment }] : [],
    },
  });
}

beforeEach(() => {
  stripe.mockReset();
  stripe.mockResolvedValue({ url: "https://checkout.stripe.com/c/pay/cs_y" });
});

describe("requestEnrolment", () => {
  it("asks to join a cohort with a payment option", async () => {
    const f = setup();
    expect(await requestEnrolment({ program: "200HR", cohortId: FALL, plan: "deposit", note: " Excited! " })).toEqual({ ok: true });
    expect(f.calls.insert[0]).toMatchObject({
      table: "enrolments",
      row: { user_id: "me", program: "200HR", cohort_id: FALL, plan: "deposit", note: "Excited!" },
    });
  });
  it("is closed until tuition is set", async () => {
    setup();
    expect(await requestEnrolment({ program: "300HR", cohortId: "", plan: "full" })).toEqual({
      ok: false,
      error: "Enrolment for this training isn't open yet.",
    });
  });
  it("offers only the payment options you set", async () => {
    const f = setup();
    f.tables.payment_settings[0].ytt200_plan_months = null;
    expect(await requestEnrolment({ program: "200HR", cohortId: FALL, plan: "plan" })).toEqual({
      ok: false,
      error: "That payment option isn't offered for this training.",
    });
  });
});

describe("payEnrolment", () => {
  it("charges the deposit once approved", async () => {
    setup({ status: "approved", plan: "deposit" });
    expect(await payEnrolment(ENROL)).toEqual({ ok: true, url: "https://checkout.stripe.com/c/pay/cs_y" });
    expect(stripe.mock.calls[0][1]).toMatchObject({
      mode: "payment",
      line_items: [{ price_data: { unit_amount: 50000 } }],
      metadata: { user_id: "me", kind: "ytt_deposit", item_id: ENROL },
    });
  });
  it("then the balance", async () => {
    setup({ status: "enrolled", plan: "deposit", paid_cents: 50000 });
    await payEnrolment(ENROL);
    expect(stripe.mock.calls[0][1]).toMatchObject({ line_items: [{ price_data: { unit_amount: 230000 } }], metadata: { kind: "ytt_balance" } });
  });
  it("sets up monthly payments for a plan", async () => {
    setup({ status: "approved", plan: "plan" });
    await payEnrolment(ENROL);
    expect(stripe.mock.calls[0][1]).toMatchObject({
      mode: "subscription",
      line_items: [{ price_data: { unit_amount: 46667, recurring: { interval: "month" } } }],
      metadata: { kind: "ytt_plan", item_id: ENROL },
      subscription_data: { metadata: { kind: "ytt_plan", enrolment_id: ENROL, plan_months: "6", user_id: "me" } },
    });
  });
  it("waits for approval", async () => {
    setup({ status: "requested", plan: "full" });
    expect(await payEnrolment(ENROL)).toEqual({ ok: false, error: "Your request is waiting for approval." });
  });
  it("says when it's paid in full", async () => {
    setup({ status: "enrolled", plan: "full", paid_cents: 280000 });
    expect(await payEnrolment(ENROL)).toEqual({ ok: false, error: "Your tuition is paid. Thank you!" });
  });
  it("charges the price locked in when they asked, early bird and all", async () => {
    setup({ status: "approved", plan: "full", total_cents: 230000 });
    await payEnrolment(ENROL);
    expect(stripe.mock.calls[0][1]).toMatchObject({ line_items: [{ price_data: { unit_amount: 230000 } }], metadata: { kind: "ytt_full", list_cents: "230000" } });
  });
  it("works the monthly plan and the balance from that price", async () => {
    setup({ status: "approved", plan: "plan", total_cents: 240000 });
    await payEnrolment(ENROL);
    expect(stripe.mock.calls[0][1]).toMatchObject({ line_items: [{ price_data: { unit_amount: 40000 } }] });
    stripe.mockClear();
    setup({ status: "enrolled", plan: "deposit", paid_cents: 50000, total_cents: 250000 });
    await payEnrolment(ENROL);
    expect(stripe.mock.calls[0][1]).toMatchObject({ line_items: [{ price_data: { unit_amount: 200000 } }] });
  });
  it("adds a scholarship gift as its own line, kept out of the tuition", async () => {
    setup({ status: "approved", plan: "deposit" });
    await payEnrolment(ENROL, 5000);
    expect(stripe.mock.calls[0][1]).toMatchObject({
      line_items: [{ price_data: { unit_amount: 50000 } }, { price_data: { unit_amount: 5000, product_data: { name: "Scholarship gift" } } }],
      metadata: { kind: "ytt_deposit", list_cents: "50000" },
    });
  });
  it("only takes the gift amounts offered, and none on a monthly plan", async () => {
    setup({ status: "approved", plan: "full" });
    expect(await payEnrolment(ENROL, 123)).toEqual({ ok: false, error: "Please choose one of the gift amounts." });
    setup({ status: "approved", plan: "plan" });
    await payEnrolment(ENROL, 5000);
    expect(stripe.mock.calls[0][1].line_items).toHaveLength(1);
  });
});
