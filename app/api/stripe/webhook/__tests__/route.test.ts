// @vitest-environment node
import { vi } from "vitest";
const stripe = vi.hoisted(() => vi.fn());
const sync = vi.hoisted(() => vi.fn());
vi.mock("@/lib/stripe", () => ({ stripe, stripeReady: () => true }));
vi.mock("@/lib/payments", () => ({ syncSubscription: sync, fulfillCheckout: vi.fn(), recordPurchase: vi.fn() }));
import { POST } from "@/app/api/stripe/webhook/route";

it("records the plan as it is now when Stripe resends an old event", async () => {
  const now = { id: "sub_1", customer: "cus_1", status: "active" };
  stripe.mockImplementation(async (path: string) =>
    path.startsWith("events/")
      ? { id: "evt_1", type: "customer.subscription.created", data: { object: { ...now, status: "incomplete" } } }
      : now,
  );
  const res = await POST(new Request("https://x.test", { method: "POST", body: JSON.stringify({ id: "evt_1" }) }));
  expect(res.status).toBe(200);
  expect(stripe).toHaveBeenCalledWith("subscriptions/sub_1", {}, "GET");
  expect(sync).toHaveBeenCalledWith(now);
});
