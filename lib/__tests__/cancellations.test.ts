import { vi } from "vitest";
const stripe = vi.hoisted(() => vi.fn());
vi.mock("@/lib/stripe", () => ({ stripe }));
import { cancellationsFrom, ensureCancelSurvey, loadCancellations } from "@/lib/cancellations";

beforeEach(() => {
  stripe.mockReset();
});

describe("ensureCancelSurvey", () => {
  it("turns the survey on when it's off, keeping cancel at the end of the paid time", async () => {
    stripe.mockResolvedValue({ features: { subscription_cancel: { cancellation_reason: { enabled: false } } } });
    await ensureCancelSurvey("bpc_1");
    expect(stripe.mock.calls[1][0]).toBe("billing_portal/configurations/bpc_1");
    expect(stripe.mock.calls[1][1].features.subscription_cancel).toMatchObject({ enabled: true, mode: "at_period_end", cancellation_reason: { enabled: true } });
  });
  it("leaves it alone when it's on", async () => {
    stripe.mockResolvedValue({ features: { subscription_cancel: { cancellation_reason: { enabled: true } } } });
    await ensureCancelSurvey("bpc_1");
    expect(stripe).toHaveBeenCalledTimes(1);
  });
  it("never throws, so members can always reach the billing page", async () => {
    stripe.mockRejectedValue(new Error("down"));
    await expect(ensureCancelSurvey("bpc_1")).resolves.toBeUndefined();
  });
});

describe("cancellations", () => {
  const sub = (id: string, more: object) => ({ id, status: "active", metadata: { user_id: "u" }, ...more });
  it("lists cancelled plans newest first, without tuition plans, other Stripe sales or active members", () => {
    const got = cancellationsFrom([
      sub("a", {}),
      sub("b", { cancel_at_period_end: true, canceled_at: 100, cancellation_details: { feedback: "too_expensive", comment: " Money is tight " } }),
      sub("c", { status: "canceled", canceled_at: 200, metadata: { user_id: "u", plan: "coach" } }),
      sub("d", { cancel_at_period_end: true, metadata: { user_id: "u", kind: "ytt_plan" } }),
      sub("e", { status: "canceled", metadata: {} }),
    ]);
    expect(got.map((c) => [c.id, c.plan, c.reason, c.comment])).toEqual([
      ["c", "Cue Coach", "No reason given", null],
      ["b", "Membership", "It's too expensive", "Money is tight"],
    ]);
  });
  it("says when Stripe can't be reached", async () => {
    stripe.mockRejectedValue(new Error("down"));
    expect(await loadCancellations()).toBeNull();
  });
});
