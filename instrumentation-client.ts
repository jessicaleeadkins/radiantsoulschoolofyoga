import { initBotId } from "botid/client/core";

// Vercel BotID: an invisible check on the sign-up form, which posts to /register.
initBotId({
  protect: [{ path: "/register", method: "POST" }],
});
