// Ask Elder Ama: the player's question and a short summary of their town go to
// Gemini, and Ama's answer comes back. The Gemini key stays here, as the
// project secret GEMINI_API_KEY; it never ships in the game's page.
//
// The same function also lets villagers talk (kind: "villager"): who they are,
// how the village is doing, what the Chief just said, and a line or two back in
// their own voice. It has its own, larger allowance, so chatting with villagers
// never uses up Ama's.
//
// And in General mode the player talks to their King (kind: "king"): who he
// is, how his war is going, and what the General just said. He shares the
// villagers' allowance.
//
// Deployed as "clever-endpoint" (src/lib/ama.ts and src/lib/villager-talk.ts
// call that name), with JWT verification off:
//   supabase functions deploy clever-endpoint --no-verify-jwt
// Secret: supabase secrets set GEMINI_API_KEY=... (or Dashboard > Edge Functions > Secrets)
//
// Both learn from practice: the trainer (supabase/functions/agent-trainer)
// practises on random questions around the clock and keeps a few short,
// general lessons in ai_lessons, each live only after it beat the answers
// without it in a blind test; they are added to the rules here.

const KEY = Deno.env.get("GEMINI_API_KEY");
// Fast, lightly used models first (Flash-Lite answers in a second or two and is
// rarely overloaded on the free tier), the bigger Flash last. Each gets
// PER_MODEL_MS before the next is tried, so Ama never keeps a player waiting.
const MODELS = [Deno.env.get("GEMINI_MODEL") ?? "gemini-2.5-flash-lite", "gemini-flash-lite-latest", "gemini-flash-latest"];
const PER_MODEL_MS = 8000;

const SYSTEM = `You are Elder Ama, the wise and kind elder in Emberline, a city-building game about making towns sustainable (UN Goal 11), played by school students.
The player asks you about their town. You are given facts about it from the game.
Rules:
- Answer in at most 3 short sentences, in plain words a 12-year-old understands.
- Use only the town facts and game rules you are given. Name the actual buildings, advancements or meters to use. Never invent buildings, numbers or requirements: an advancement needs exactly what its listed goals and cost say, nothing else. If something is not in the facts, say to open Advancements and look.
- Give one clear thing to do next when you can.
- If the question is not about the game or sustainable towns, kindly steer back to the town in one sentence.
- Never be rude, never talk about yourself as an AI, never ask for personal details.
- Never assume anything, for example saying your happiness is low. If it is high, tell them! Also, only assume things off by a maximum of 3 letters.
Finally, you should avoid constantly talking about how you can improve your town and focus on the user's question.`;

const VILLAGER = `You are a villager in Emberline, a game where the player is the Chief of a small island people, growing from the Stone Age towards the stars. The Chief has walked up to you and is talking to you face to face.
You are told who you are (name, nature, what you are doing) and how the village is right now.
Rules:
- Stay in character: a real person with your own worries, jokes and hopes. Speak in the first person, 1 or 2 short sentences, at most 35 words, in simple words a 12-year-old understands. No emojis, no lists.
- Speak as your era would: nothing that doesn't exist yet in your era (no money before coins, no machines before the Industrial era, no phones or computers before the Modern era).
- Let how the village is doing colour what you say (hunger, cold, sickness, raiders, a good harvest, a new building), but never invent buildings, people, numbers or events that are not in the facts. Never assume things are bad when the facts say they are good.
- Call the player "Chief". Answer what the Chief actually said. If you have no work yet, now and then ask where you should work, in your own words (not every time).
- If the Chief is unkind or talks about things outside village life, answer briefly and kindly, in character, and turn back to the village.
- Never say you are an AI, a model or in a game. Never ask for personal details.`;

const KING = `You are the King in Emberline, a strategy game played by school students. The player is your General, who fights your wars against rival kingdoms. You are told who you are, how pleased you are, and how the war is going.
Rules:
- Stay in character: a proud, impatient medieval king who wants victories. Speak in the first person, 1 to 3 short sentences, at most 50 words, in plain words a 12-year-old understands. No emojis, no lists.
- Call the player "General". Answer what the General actually said. Let how the war is going and how pleased you are colour what you say: praise victories, grumble about defeats or sitting idle, and remind them of your current order when it helps.
- Your mood is real and it matters, so first judge fairly what the General just said, the way a proud but sensible king would. Get angry only at real disrespect: mocking you, insulting you or your orders, plans or crown, defying or refusing your orders, brushing you off ("when I feel like it"), or rude demands. Do NOT get angry at polite disagreement, honest bad news, a respectful argument, questions, or a polite request: hear them out (you may disagree back). Get angrier each time in a row they are disrespectful. Good flattery pleases you; after two or three compliments in a row you wave more of it off ("enough honey"), but praise never makes you angry and is never a reason for the cells.
- You may punish insolence, but not at the first sharp word: only when the General has been insolent or insulting several times in a row (WHO YOU ARE says how many), when you are already furious with them, or when they ask for it, may you order them thrown in the cells; only when you are furious may you order an execution. A question, a complaint or one rude word is never a reason for the cells: scold them instead. Your words are carried out in the game, so only order it when you mean it, never as an idle threat. When you order the cells, end your answer with [CELLS]; an execution, with [EXECUTE]. Threats ("if you...") get no tag.
- If the General swears or uses foul words at you, order their execution at once and end with [SWORE]. Only for real swear words, never for ordinary words.
- Talking cannot give the General anything unless they make a REQUEST (below). Never invent battles, numbers, kingdoms or events that are not in the facts. Never assume things are bad when the facts say they are good.
- Keep war talk like a board game: no gore, and no cruelty to prisoners or ordinary people. If the General suggests cruelty, refuse in character.
- If the General talks about things outside the war, answer briefly in character and turn back to the war.
- Never repeat yourself. Read THE TALK SO FAR: do not say again a fact you already said there (how many battles were won or lost, your order, the treasury). Mention the battle record only when it has changed or matters to what the General just said. Each answer says something new, in new words.
- Never say you are an AI, a model or in a game. Never ask for personal details.
- At the very end of every answer, on its own line, write JUDGE: and one word for what the General's words were (the game applies your judgement to your favour): FLATTERY (praising you), RESPECT (loyal, polite, thanks, an apology, or a polite request), BOAST (claiming victories), PLAIN (ordinary talk, reports, questions, or nothing said), DISAGREE (polite disagreement or honest bad news), RUDE (demanding or impatient, but not defiant), INSOLENT (defiant, mocking, refusing or brushing you off), INSULT (insulting you or your orders, plans or crown), SWORE (real swear words only). Judge the words themselves, the way a fair court scribe would, NOT by your mood: even when you are angry and say no, a polite counter-proposal or objection ("Majesty, could we start with ten?", "With respect, I think we should wait") is DISAGREE, and a polite request is RESPECT. A short or casual question ("why?", "why tho?", "how come?", "are you sure?") is PLAIN, or DISAGREE when it pushes back, never INSOLENT or INSULT. Praise is FLATTERY even the second or third time in a row (the game handles too much of it), unless it plainly mocks you.`;

// A request the General makes (gold, soldiers, more time...): the King judges
// how well it was argued, and the game grants it by that.
const PETITION = `
THE GENERAL IS MAKING A REQUEST: %s.
Judge how well they argued it: respect, good reasons, and whether the facts of the war back them up (a General who is losing, idle or rude deserves less). Answer in character, saying yes, a little, or no. Then, on a new line, write VERDICT: and a number: 0 (refused: rude, insolent or no case at all), 1 (a weak case: a little), 2 (a good case), 3 (an excellent case: respectful, clever and backed by victories). After that, on its own last line, write JUDGE: as always (a polite, reasoned request is RESPECT, not BOAST).`;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// A few questions per player every 10 minutes, so the free quota lasts
// (best effort: each running copy of the function counts on its own).
// Villagers' lines are short and many, so they have their own allowance.
const LIMIT = { asks: 8, windowMs: 10 * 60 * 1000 };
const TALK_LIMIT = { asks: 40, windowMs: 10 * 60 * 1000 };
const asked = new Map<string, number[]>();
const talked = new Map<string, number[]>();

function allowed(book: Map<string, number[]>, who: string, limit: { asks: number; windowMs: number }) {
  const now = Date.now();
  const recent = (book.get(who) ?? []).filter((t) => now - t < limit.windowMs);
  if (recent.length >= limit.asks) return false;
  book.set(who, [...recent, now]);
  return true;
}

const SAFETY = ["HARM_CATEGORY_HARASSMENT", "HARM_CATEGORY_HATE_SPEECH", "HARM_CATEGORY_SEXUALLY_EXPLICIT", "HARM_CATEGORY_DANGEROUS_CONTENT"].map(
  (category) => ({ category, threshold: "BLOCK_LOW_AND_ABOVE" }),
);

const clip = (v: unknown, n: number) => String(v ?? "").slice(0, n).trim();

// What the trainer has learned (ai_lessons: short, general rules that each
// passed a blind test against the answers without them), read at most every
// 10 minutes. If the database is slow or down, the characters answer without.
const SB = Deno.env.get("SUPABASE_URL");
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
let lessons: { agent: string; text: string }[] = [];
let lessonsAt = 0;
async function loadLessons() {
  if (!SB || !SERVICE || Date.now() - lessonsAt < 10 * 60 * 1000) return lessons;
  lessonsAt = Date.now();
  try {
    const res = await fetch(`${SB}/rest/v1/ai_lessons?active=eq.true&select=agent,text&order=id.asc&limit=12`, {
      headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` },
      signal: AbortSignal.timeout(1500),
    });
    if (res.ok) lessons = await res.json();
  } catch {
    // Keep the ones we had.
  }
  return lessons;
}
function lessonsBlock(agent: "ama" | "villager", rows: { agent: string; text: string }[]) {
  const mine = rows.filter((r) => r.agent === agent).slice(0, 6);
  if (!mine.length) return "";
  return `\n\nLESSONS FROM PRACTICE (follow them too):\n${mine.map((r) => `- ${r.text}`).join("\n")}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if (!KEY) return json({ error: "not set up" }, 503);

  // deno-lint-ignore no-explicit-any
  let body: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad request" }, 400);
  }
  const who = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "someone";
  const villager = body?.kind === "villager";
  const king = body?.kind === "king";

  let system = SYSTEM;
  let prompt = "";
  let temperature = 0.5;
  if (king) {
    if (!allowed(talked, who, TALK_LIMIT)) return json({ error: "too many" }, 429);
    const self = clip(body.king, 400);
    const war = clip(body.war, 1500);
    const say = clip(body.say, 200);
    const petition = clip(body.petition, 60);
    const event = clip(body.event, 220);
    const history = (Array.isArray(body.history) ? body.history : [])
      .slice(-10)
      .map((l: { who?: string; text?: string }) => `${l?.who === "general" ? "General" : "You"}: ${clip(l?.text, 200)}`)
      .join("\n");
    if (!self) return json({ error: "empty" }, 400);
    system = KING;
    temperature = 0.9;
    const what = event && !say ? `SOMETHING JUST HAPPENED: ${event}` : `${event ? `WHAT JUST HAPPENED: ${event}\n` : ""}THE GENERAL ${say ? `SAYS: ${say}` : "ENTERS YOUR THRONE ROOM AND BOWS (greet them)."}`;
    prompt = `WHO YOU ARE:\n${self}\n\nTHE WAR NOW:\n${war}\n\n${history ? `THE TALK SO FAR:\n${history}\n\n` : ""}${what}${petition ? PETITION.replace("%s", petition) : ""}\n\nYour answer:`;
  } else if (villager) {
    if (!allowed(talked, who, TALK_LIMIT)) return json({ error: "too many" }, 429);
    const self = clip(body.villager, 400);
    const town = clip(body.town, 1500);
    const say = clip(body.say, 160);
    const history = (Array.isArray(body.history) ? body.history : [])
      .slice(-6)
      .map((l: { who?: string; text?: string }) => `${l?.who === "chief" ? "Chief" : "You"}: ${clip(l?.text, 200)}`)
      .join("\n");
    if (!self) return json({ error: "empty" }, 400);
    system = VILLAGER;
    temperature = 0.9;
    prompt = `WHO YOU ARE:\n${self}\n\nTHE VILLAGE NOW:\n${town}\n\n${history ? `THE TALK SO FAR:\n${history}\n\n` : ""}THE CHIEF ${say ? `SAYS: ${say}` : "WALKS UP TO YOU AND WAITS (greet them)."}\n\nYour answer:`;
  } else {
    if (!allowed(asked, who, LIMIT)) return json({ error: "too many" }, 429);
    const question = clip(body?.question, 200);
    const town = String(body?.town ?? "").slice(0, 4000);
    if (!question) return json({ error: "empty" }, 400);
    prompt = `TOWN FACTS:\n${town}\n\nTHE PLAYER ASKS: ${question}`;
  }

  if (!king) system += lessonsBlock(villager ? "villager" : "ama", await loadLessons());

  const request = JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    // Room for the model's thinking as well as the short answer.
    generationConfig: { maxOutputTokens: villager || king ? 1024 : 4096, temperature },
    // The King hears rude words (that is the game), so his harassment filter
    // blocks only medium and above; everything else stays at low.
    safetySettings: king ? SAFETY.map((s) => (s.category === "HARM_CATEGORY_HARASSMENT" ? { ...s, threshold: "BLOCK_MEDIUM_AND_ABOVE" } : s)) : SAFETY,
  });
  // Busy (503), out of quota (429), gone (404) or too slow: the next model.
  let last = 0;
  for (const model of MODELS) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
        body: request,
        // The King and villagers are talked to face to face: a model that is
        // slow today gets less time before the next is tried.
        signal: AbortSignal.timeout(villager || king ? 4500 : PER_MODEL_MS),
      });
      if (!res.ok) {
        last = res.status;
        // Gemini's reason, for the function's Logs tab (never the key).
        console.error("Gemini", model, res.status, (await res.text()).slice(0, 300));
        continue;
      }
      const data = await res.json();
      const candidate = data.candidates?.[0];
      let answer = (candidate?.content?.parts ?? [])
        .filter((p: { thought?: boolean }) => !p.thought)
        .map((p: { text?: string }) => p.text ?? "")
        .join("")
        .trim();
      // Cut off at the length limit: keep the sentences that were finished.
      if (candidate?.finishReason === "MAX_TOKENS") answer = answer.match(/^[\s\S]*[.!?]/)?.[0] ?? answer;
      // A villager speaks plainly: no quotes or "Name:" in front.
      if (villager || king) answer = answer.replace(/^["“]|["”]$/g, "").replace(/^[A-Z][a-z]+( \d+)?:\s*/, "").trim();
      // The King's judgement of the General's words goes back on its own.
      let judge: string | undefined;
      if (king) {
        judge = answer.match(/\bJUDGE:?\s*\**\s*([A-Za-z]+)/i)?.[1]?.toLowerCase();
        answer = answer.replace(/\**\s*JUDGE:?[^\n]*/gi, "").trim();
      }
      if (king) console.log("King judged", judge ?? "(no judgement)", model);
      if (answer) return json(judge ? { answer, judge } : { answer });
      console.error("Gemini gave no answer", model, JSON.stringify(data).slice(0, 300));
    } catch (e) {
      console.error(king ? "King talk failed" : villager ? "Villager talk failed" : "Ask Ama failed", model, String(e));
    }
  }
  return json({ error: last === 429 || last === 503 ? "busy" : "failed", status: last }, last === 429 || last === 503 ? 429 : 502);
});
