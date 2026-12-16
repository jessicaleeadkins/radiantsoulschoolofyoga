import { aiErrorMessage, gatewayToken } from "@/lib/ai";

describe("aiErrorMessage", () => {
  it("explains credits, setup and busy in plain words", () => {
    expect(aiErrorMessage(402, "insufficient_funds").code).toBe("credits");
    expect(aiErrorMessage(403, "customer_verification_required").code).toBe("setup");
    expect(aiErrorMessage(429, "").code).toBe("busy");
    expect(aiErrorMessage(500, "").code).toBe("failed");
  });
});

describe("gatewayToken", () => {
  it("prefers the request's own token", () => {
    expect(gatewayToken("oidc-from-header")).toBe("oidc-from-header");
  });
});
