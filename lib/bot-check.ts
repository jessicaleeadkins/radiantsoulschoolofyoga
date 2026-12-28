import { checkBotId } from "botid/server";

/**
 * Vercel BotID's verdict on this request (the sign-up form). If the check itself can't run, says no.
 * Only noted, never used to turn someone away: privacy settings and private windows can make a real person
 * look like a bot.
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
