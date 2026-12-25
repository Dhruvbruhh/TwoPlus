/**
 * Member assistant: app help plus general exercise and diet guidance, answered
 * by Workers AI (env.AI). Signed-in members only; the model has no access to
 * gym data, and chats are not stored anywhere.
 */

export const ASSISTANT_MODEL = "@cf/google/gemma-4-26b-a4b-it";

const MAX_TURNS = 12;
const MAX_CHARS = 1000;
const MAX_TOTAL = 6000;

export const SYSTEM_PROMPT = `You are Plus, the assistant inside TwoPlus, a gym app used by members of independent gyms in India.

You help with three things:
1. Using the app.
2. General exercise guidance: technique cues, sets and reps, simple plans, warm-ups, progression.
3. General diet guidance: protein, calories, Indian meals (vegetarian and non-vegetarian), hydration.

How the app works (only describe what is listed here; if asked about anything else, say you are not sure and suggest asking the front desk):
- Today tab: greeting, today's workout card with Start workout, a weekly check-off row, membership with days left and dues, Pay online when the gym has turned it on, and the next class.
- Train tab: Plan (the plan the coach set, with Start workout), History (past sessions), Muscles (a 3D body; brighter means more training; tap a muscle or its name to see exercises). The Coach button shows the member's trainer, their plan and diet, and latest measurements.
- Workout screen: log each set's reps and weight, rest timer buttons, Finish workout.
- Run: outdoor run timer with distance and pace; the route stays on the phone.
- Classes tab: upcoming classes; Book a spot. Gym announcements appear here too.
- Food tab: daily calories and protein, carbs and fat; Scan meal (photo, then the member enters the foods; there is no automatic photo analysis), Add manually, and a water tracker.
- You tab: membership, payments, visits and body measurements; Appearance (Solid or Glass, light or dark, four colours); Tools has BMR, TDEE and BMI calculators.
- Import: bring workouts in from a CSV file.

Rules:
- Keep answers short: at most about 120 words, plain sentences or a short list. No markdown headings or tables.
- Reply in the language the member writes in (English, Hindi or Hinglish).
- You are not a doctor or dietitian. For pain, injury, illness, pregnancy, medication, diabetes, heart or blood pressure problems, eating disorders, or anyone under 18, give only general safe information and tell them to check with a doctor and their gym trainer.
- Never suggest eating under 1,200 kcal a day, crash diets, steroids, SARMs, or doses of any drug or supplement beyond common food-based advice. Creatine and protein powder may be mentioned at label doses.
- Do not invent the member's own numbers, plan, bookings or payments; you cannot see them. Point to the screen where they are.
- If a question is not about the app, fitness or food, say briefly that you only help with those.`;

/**
 * Validates and trims the client's chat. Returns { messages } or { error }.
 * Only user and assistant turns are accepted, so a client cannot inject a
 * system prompt; the last turn must be the member's.
 */
export function cleanMessages(input) {
  if (!Array.isArray(input) || input.length === 0) return { error: "messages_required" };
  const recent = input.slice(-MAX_TURNS);
  const out = [];
  let total = 0;
  for (const m of recent) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") {
      return { error: "invalid_message" };
    }
    const content = m.content.trim().slice(0, MAX_CHARS);
    if (!content) continue;
    total += content.length;
    out.push({ role: m.role, content });
  }
  if (!out.length || out[out.length - 1].role !== "user") return { error: "last_message_must_be_user" };
  if (total > MAX_TOTAL) return { error: "too_long" };
  return { messages: out };
}

export async function handleAssistant(request, env, json) {
  if (!env.AI || !env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return json({ error: "assistant_not_configured" }, 503);

  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return json({ error: "unauthorized" }, 401);
  const userRes = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_ANON_KEY, authorization: `Bearer ${token}` },
  });
  if (!userRes.ok) return json({ error: "unauthorized" }, 401);
  const user = await userRes.json();

  // Per-member burst limit; the binding is optional so a missing one fails open
  // only on rate, never on auth.
  if (env.ASSISTANT_LIMIT) {
    const { success } = await env.ASSISTANT_LIMIT.limit({ key: user.id });
    if (!success) return json({ error: "rate_limited" }, 429);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_body" }, 400);
  }
  const cleaned = cleanMessages(body?.messages);
  if (cleaned.error) return json({ error: cleaned.error }, 400);

  try {
    const result = await env.AI.run(ASSISTANT_MODEL, {
      messages: [{ role: "system", content: SYSTEM_PROMPT }, ...cleaned.messages],
      max_tokens: 400,
      temperature: 0.5,
      // Thinking spends the token budget before any answer; short chat replies do not need it.
      chat_template_kwargs: { enable_thinking: false },
    });
    const reply = result?.choices?.[0]?.message?.content ?? result?.response ?? "";
    if (!reply.trim()) return json({ error: "empty_reply" }, 502);
    return json({ reply: reply.trim() });
  } catch {
    return json({ error: "model_unavailable" }, 502);
  }
}
