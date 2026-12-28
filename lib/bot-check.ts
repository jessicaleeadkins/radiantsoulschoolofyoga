import { checkBotId } from "botid/server";

/**
 * Vercel BotID's verdict on this request (the sign-up form). If the check itself can't run, we let the
 * person through rather than block a real sign-up.
 */
export async function looksLikeBot(): Promise<boolean> {
  try {
    const { isBot } = await checkBotId();
    return isBot;
  } catch (error) {
    console.error("bot check failed", error instanceof Error ? error.message : error);
    return false;
  }
}
