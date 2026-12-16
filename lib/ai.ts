// Calls the AI through Vercel AI Gateway's OpenAI-compatible endpoint. On Vercel the deployment's
// own OIDC token signs the request, so there's no key to keep; AI_GATEWAY_API_KEY is a fallback.

const ENDPOINT = "https://ai-gateway.vercel.sh/v1/chat/completions";
/** The model, from the gateway's live list. Change it in Vercel with AI_GATEWAY_MODEL. */
export const COACH_MODEL = process.env.AI_GATEWAY_MODEL || "anthropic/claude-sonnet-5.5";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };
/** `cutOff`: the answer stopped at the token cap, so it may be incomplete. */
export type AiResult = { ok: true; text: string; tokens: number; cutOff: boolean } | { ok: false; error: string; code: string };

export function gatewayToken(oidcHeader?: string | null): string | null {
  return oidcHeader || process.env.VERCEL_OIDC_TOKEN || process.env.AI_GATEWAY_API_KEY || null;
}

/** Plain-language messages for what the gateway can send back. */
export function aiErrorMessage(status: number, type: string): { error: string; code: string } {
  if (status === 402) return { code: "credits", error: "The coach is paused while the school tops up its AI credits. Please try again later." };
  if (status === 403 && type === "customer_verification_required")
    return { code: "setup", error: "The coach isn't switched on yet. An admin needs to finish the AI setup in Vercel." };
  if (status === 401) return { code: "setup", error: "The coach isn't connected yet. An admin needs to finish the AI setup in Vercel." };
  if (status === 429) return { code: "busy", error: "The coach is busy right now. Please try again in a minute." };
  return { code: "failed", error: "The coach couldn't answer just now. Please try again." };
}

export async function chat(messages: ChatMessage[], opts: { token: string | null; maxTokens?: number; user?: string }): Promise<AiResult> {
  if (!opts.token) return { ok: false, ...aiErrorMessage(401, "") };
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${opts.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: COACH_MODEL,
        messages,
        max_tokens: opts.maxTokens ?? 2000,
        temperature: 0.4,
        ...(opts.user ? { user: opts.user } : {}),
      }),
      signal: AbortSignal.timeout(150_000),
    });
    const body = (await res.json().catch(() => null)) as {
      choices?: { message?: { content?: string }; finish_reason?: string }[];
      usage?: { total_tokens?: number };
      error?: { type?: string; message?: string };
    } | null;
    if (!res.ok) {
      console.error("AI Gateway error", res.status, body?.error?.type, body?.error?.message);
      return { ok: false, ...aiErrorMessage(res.status, body?.error?.type ?? "") };
    }
    const text = body?.choices?.[0]?.message?.content ?? "";
    const cutOff = body?.choices?.[0]?.finish_reason === "length";
    if (cutOff) console.warn("AI Gateway answer reached the token cap", opts.maxTokens ?? 2000);
    if (!text) {
      console.error("AI Gateway answer was empty", body?.choices?.[0]?.finish_reason);
      return { ok: false, ...aiErrorMessage(500, "") };
    }
    return { ok: true, text, tokens: body?.usage?.total_tokens ?? 0, cutOff };
  } catch (e) {
    console.error("AI Gateway request failed", (e as Error).message);
    return { ok: false, ...aiErrorMessage(500, "") };
  }
}
