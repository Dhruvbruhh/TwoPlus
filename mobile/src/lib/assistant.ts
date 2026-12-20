import { supabase } from "./supabase";
import { isDemo } from "./demo";

/**
 * Plus, the in-app assistant. The model runs on the Worker (worker/assistant.js)
 * behind the member's own session; nothing here holds a key. Chats live only in
 * the screen's state and are not saved.
 */

export type ChatTurn = { role: "user" | "assistant"; content: string };

const SITE = "https://twoplus.fit";

// The sample membership has no session, so the starter questions get fixed answers.
const DEMO_ANSWERS: Record<string, string> = {
  "how do i book a class?":
    "Open the Classes tab. You'll see upcoming classes with seats left. Tap Book a spot on the one you want. Your next booked class also shows on Today.",
  "make me a 3-day beginner plan":
    "Try full body, three days a week with a rest day between.\nDay 1: goblet squat 3x10, push-up 3 sets, dumbbell row 3x10, plank 3x30s.\nDay 2: lunge 3x10 each leg, overhead press 3x10, lat pulldown 3x10, glute bridge 3x15.\nDay 3: light deadlift 3x8, chest press 3x10, curls and pushdowns 2x12.\nWarm up first, and check Train in case your coach already set a plan.",
  "high-protein veg breakfast ideas":
    "Paneer bhurji with 2 rotis, moong dal chilla with curd, besan chilla with paneer stuffing, Greek yogurt or hung curd with nuts and fruit, or sprouts chaat with paneer cubes. Aim for about 20 to 30 g of protein at breakfast.",
  "how do i log a meal?":
    "Open the Food tab. Tap Scan meal to take a photo and then enter the foods, or Add manually to type them in. Your calories, protein, carbs and fat for the day update on the same screen.",
};

const MESSAGES: Record<string, string> = {
  rate_limited: "That's a lot of questions at once. Wait a minute and ask again.",
  unauthorized: "Sign in again to use Plus.",
  assistant_not_configured: "Plus isn't switched on for this gym yet.",
};

export async function askAssistant(chat: ChatTurn[]): Promise<string> {
  if (isDemo()) {
    const last = chat[chat.length - 1]?.content.trim().toLowerCase() ?? "";
    return (
      DEMO_ANSWERS[last] ??
      "This is the sample membership, so Plus only answers the suggested questions here. With a real account, ask anything about the app, training or food."
    );
  }
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error(MESSAGES.unauthorized);
  let res: Response;
  try {
    res = await fetch(`${SITE}/api/assistant`, {
      method: "POST",
      headers: { authorization: `Bearer ${data.session.access_token}`, "content-type": "application/json" },
      body: JSON.stringify({ messages: chat }),
    });
  } catch {
    throw new Error("No connection. Check your internet and try again.");
  }
  const body = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
  if (!res.ok || !body.reply) throw new Error(MESSAGES[body.error ?? ""] ?? "Plus couldn't answer right now. Try again.");
  return body.reply;
}
