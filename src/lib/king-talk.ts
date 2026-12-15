// Talking to the King (General mode): who he is, how his war is going in a
// few lines, and a line of his back. His words come from Gemini through the
// same Edge Function as Elder Ama and the villagers (kind: "king"). Until
// that function has been redeployed with the King in it, his lines go through
// the villagers' kind, with him described as the speaker; offline, when it's
// busy, or after a long talk, he falls back to lines of the game's own. The
// Gemini key never comes here: it stays a secret of the Edge Function.
import { GENERAL, formatYear } from "@/game/content";
import { archersOf, dukeOf, generalOrder, kingMood, kingTone, type KingTone, kingdomArmy, kingdomName, mercsOf, orderDueIn, orderReward, petitionOf, ridersOf, titleName, warshipsOf } from "@/game/engine";
import type { GameState, KingdomId } from "@/game/types";
import { isSwearing } from "@/game/swears";
import { isOffensive } from "./names";
import { PUBLISHABLE_KEY, SUPABASE_URL } from "./online";

const FUNCTION = "clever-endpoint";
// The most lines the King speaks from Gemini in one audience (then his own).
export const MAX_KING_ASKS = 10;

// A line in the audience: the General's, the King's, or what happened at court
// (favour won or lost, what he granted).
export type KingLine = { who: "general" | "king" | "court"; text: string };

const favourWord = (f: number) => (f >= 75 ? "very pleased with the General" : f >= 50 ? "fairly pleased" : f >= 25 ? "displeased and impatient" : "furious, close to dismissing the General");
const temperWord = (state: GameState) => {
  const a = kingMood(state).anger;
  return a >= 1.7 ? "You are a harsh, short-tempered king: you anger fast and forgive slowly." : a >= 1.2 ? "You are a stern king who angers quickly." : a >= 0.8 ? "You are a fair king." : "You are a patient, kindly king.";
};

export function kingOf(state: GameState) {
  const g = state.general;
  const title = titleName(state);
  const run = g?.rudeRun ?? 0;
  return [
    `You are King ${g?.king ?? "Aldric"}, ruler of ${state.nation ?? "the realm"}, a proud medieval king who wants victories. The player is your General${title ? ` (whom you made ${title})` : ""}, who fights your wars for you.`,
    temperWord(state),
    `Right now you are ${favourWord(g?.favour ?? 50)}.`,
    run >= 1 ? `The General has been insolent to you ${run} time(s) in a row: you are getting angrier each time. ${Math.max(1, kingMood(state).cells - run)} more and you throw them in the cells.` : "",
    (g?.cells ?? 0) > 0 ? `You have thrown this General in the cells ${g!.cells} time(s) before.` : "",
  ]
    .filter(Boolean)
    .join(" ")
    .slice(0, 400);
}

// How the war is going, as the King's spies and stewards tell him.
export function warNow(state: GameState): string {
  const g = state.general;
  const lines: string[] = [];
  lines.push(`Year ${formatYear(state.year)}.`);
  lines.push(`Treasury: ${Math.floor(state.resources.currency)} gold; food ${Math.floor(state.resources.food)}.`);
  lines.push(
    `Army: ${state.soldiers} soldiers (${archersOf(state)} archers, ${ridersOf(state)} riders)${mercsOf(state) ? `, ${mercsOf(state)} hired mercenaries` : ""}, ${warshipsOf(state)} warships${g?.siege ? `, ${g.siege} siege engines` : ""}.`,
  );
  if (g) {
    lines.push(`Battles won for the King: ${g.won}; lost: ${g.lost}. The King's favour: ${Math.round(g.favour)} of 100.`);
    const o = generalOrder(state);
    const due = orderDueIn(state);
    if (o) lines.push(`The King's current order: ${o.title} (reward ${orderReward(state)} gold${due !== null ? `; ${due < 200 ? "the deadline is close" : "there is time left"}` : ""}).`);
  }
  for (const id of Object.keys(state.kingdoms ?? {}) as KingdomId[]) {
    const k = state.kingdoms![id];
    const name = kingdomName(state, id);
    const held = [
      (k.unrest ?? 0) >= 50 ? `restless (unrest ${Math.round(k.unrest!)}%)` : "",
      k.garrison ? `${k.garrison} of our soldiers posted there` : "",
      k.siege ? `besieged by ${kingdomName(state, k.siege.by)}` : "",
    ].filter(Boolean);
    const free = [g?.rival === id ? "a rival empire" : "", k.rebel ? "rebels who threw off the King's rule" : "", k.vassalOf ? `bows to ${kingdomName(state, k.vassalOf)}` : ""].filter(Boolean);
    lines.push(
      k.conquered
        ? `${name}: conquered, ours now${held.length ? `; ${held.join(", ")}` : ""}.`
        : `${name}: ${g?.war.includes(id) ? "at war with us" : k.treaty ? "at peace (treaty)" : "not at war"}, army of about ${kingdomArmy(state, id)}${free.length ? `; ${free.join(", ")}` : ""}.`,
    );
  }
  if (g?.conspiracy?.noticed) lines.push("The King has heard whispers that the General is disloyal and may be plotting against him; he has no proof.");
  if (g?.accused) lines.push(`${dukeOf(g.accused.duke).duke} has told the King that the General plots against him; the General has not answered yet.`);
  if (state.raid) lines.push(`An enemy army of ${state.raid.strength} is landing on our shore right now!`);
  if (state.assault) lines.push("Our army is at sea, attacking an enemy island right now.");
  // (A secret letter about a plot against him is not his to see.)
  const lately = state.log.filter((l) => !l.startsWith("A secret letter")).slice(0, 3);
  if (lately.length) lines.push(`Lately: ${lately.join(" | ")}`);
  return lines.join("\n").slice(0, 1500);
}

// Whether the Edge Function knows the King yet (once we know, we stop asking it).
let kingKnown: boolean | null = null;

async function ask(body: object): Promise<Response> {
  return fetch(`${SUPABASE_URL}/functions/v1/${FUNCTION}`, {
    method: "POST",
    // Room for the Edge Function to try its next model when one is slow.
    signal: AbortSignal.timeout(15000),
    headers: { apikey: PUBLISHABLE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

// What the King's AI can tell the game at the end of a line (the Edge
// Function asks for these tags): a sentence he passes ("[CELLS]",
// "[EXECUTE]", "[SWORE]") and how well a petition was argued ("VERDICT: 0-3").
export type KingSentence = "cells" | "execute" | "swore";
// `tone`: how his AI judged the General's words ("JUDGE: ..."), which the
// game then applies to his favour (offline, the game reads them itself).
export type KingReply = { line: string; offline: boolean; verdict?: number; sentence?: KingSentence; tone?: KingTone };
const JUDGED: Record<string, KingTone> = {
  flattery: "flatter",
  respect: "respect",
  boast: "boast",
  plain: "plain",
  disagree: "plain",
  rude: "rude",
  insolent: "insolent",
  insult: "insult",
  swore: "insult",
};

// A plainly polite line ("Majesty, could we start with ten?") is never just
// rude, even when the King is in a foul mood and calls it that: it counts as
// disagreement. Mocking (insolent) and insults still count, polite or not.
// And a plain question ("why tho?", "how come?", "are you sure?") is not an
// insult or insolence, however short or casual: it is at most a little rude.
// Praise is flattery even the second or third time in a row, when his AI
// calls it mocking: the game itself makes too much of it stop pleasing him
// (and then annoy him a little). Plainly mocking praise ("so wise lol") the
// game reads as insolent itself, so that still counts.
export function fairly(judged: KingTone | undefined, said: string): KingTone | undefined {
  if (!said || !judged) return judged;
  const own = kingTone(said);
  if (own === "flatter" && (judged === "rude" || judged === "insolent" || judged === "insult")) return "flatter";
  if (judged === "rude") return own === "respect" || own === "flatter" ? "plain" : judged;
  if ((judged === "insult" || judged === "insolent") && isQuestion(said) && (own === "plain" || own === "respect" || own === "flatter" || own === "boast")) return own === "plain" ? "rude" : "plain";
  return judged;
}

const ASKING = /^\W*(why|how|what|when|where|who|which|wdym|huh|really|are|is|do|does|did|can|could|would|will|should|shall|may|isn't|aren't|don't|won't|but why|but how|ok but|okay but|so why)\b/i;
// A question: ends in "?", or starts like one ("why tho", "how come").
export function isQuestion(said: string): boolean {
  const s = said.trim();
  return s.length > 0 && s.length <= 120 && (s.endsWith("?") || ASKING.test(s));
}

// His line without the order in it ("Guards, take the General away!"), when
// the game does not carry the order out. What is left, or a curt word.
export function withoutOrder(line: string): string {
  const kept = line.split(/(?<=[.!?])\s+/).filter((s) => CONDITIONAL.test(s) || !(CELLS.test(s) || DEATH.test(s)));
  const out = kept.join(" ").trim();
  return out || "Mind your tongue, General. I will not ask twice.";
}

// A threat, not an order: "if you...", "one more word and...", "the guards
// will...", "you may yet see the cells". Only orders are carried out.
const CONDITIONAL = /\b(if|unless|next time|one more|once more|another|again|or else|or i|or you|or the|or my|dare|before i|should you|lest|careful|consider|warn|warning|would|could|will|shall|going to|may|might|perhaps|soon|yet|test|tempt|risk|until you|keep this up|keep it up|continue)\b|'ll\b|\?/i;
const CELLS = /(guards?\b[^.!?]*\b(take|seize|drag|throw|arrest|lock|remove|escort|haul)\b)|(^\W*(now\s+)?(take|seize|drag|throw|arrest|lock|haul)\s+(him|her|them|the general|this (one|fool|traitor|wretch))\b)|(\b(to|in|into)\s+the\s+(dungeons?|cells?|dark cells|stocks|tower)\b)|(\bthrow(n)?\b[^.!?]*\b(dungeons?|cells?)\b)/i;
const DEATH = /\b(execute|executed|execution|headsman|behead|beheaded|gallows|to the block|off with (his|her|their|your|the general's) head)\b/i;
// The sentence in what he said, when his AI didn't tag it (an older Edge
// Function): an order, not a threat ("if you...").
export function sentenceIn(line: string): KingSentence | undefined {
  const orders = line.split(/(?<=[.!?])\s+/).filter((s) => !CONDITIONAL.test(s));
  if (orders.some((s) => DEATH.test(s))) return "execute";
  if (orders.some((s) => CELLS.test(s))) return "cells";
  return undefined;
}
// The tags off the end of his line, and what they say.
export function readReply(answer: string): { line: string; verdict?: number; sentence?: KingSentence; tone?: KingTone } {
  let line = answer;
  let verdict: number | undefined;
  let sentence: KingSentence | undefined;
  const j = line.match(/\bJUDGE:?\s*\**\s*([A-Za-z]+)/i);
  const tone = j ? JUDGED[j[1].toLowerCase()] : undefined;
  if (j) line = line.replace(/\**\s*JUDGE:?[^\n]*/gi, "");
  const v = line.match(/VERDICT:?\s*([0-3])/i);
  if (v) verdict = Number(v[1]);
  const t = line.match(/\[(CELLS|EXECUTE|SWORE)\]/i);
  if (t) sentence = t[1].toLowerCase() as KingSentence;
  line = line
    .replace(/VERDICT:?\s*[0-3]\.?/gi, "")
    .replace(/\[(CELLS|EXECUTE|SWORE|NONE)\]/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  return { line, verdict, sentence, tone };
}

// A line of the King's back to what the General said ("" = the audience
// begins). `petition`: what the General is asking for (the King's AI judges
// how well they argue it). `event`: what just happened that he must react to.
export async function talkToKing(
  say: string,
  history: KingLine[],
  state: GameState,
  asked: number,
  opts: { petition?: string; event?: string } = {},
): Promise<KingReply> {
  const said = history.filter((l) => l.who === "king").map((l) => l.text);
  const own = (): KingReply => ({ line: ownKingLine(state, say, said, opts.event), offline: true });
  // A sentence read from his words alone (not tagged by his AI) only counts
  // when the General gave him cause.
  const own_tone = say ? kingTone(say) : "plain";
  const angry = (t: KingTone) => t === "insult" || t === "insolent" || t === "rude" || (state.general?.favour ?? 50) < 35;
  // A sentence his AI tagged is carried out only when the General gave him
  // cause (as his AI judged it) and his words really order it (a threat,
  // tagged or not, is only a threat). Swearing is caught by the game itself
  // before he answers.
  const carried = (tag: KingSentence | undefined, line: string, judged?: KingTone): KingSentence | undefined => {
    if (!say || !angry(judged ?? own_tone)) return undefined;
    const order = sentenceIn(line);
    if (!order) return undefined;
    if (tag === "swore") return isSwearing(say) ? "swore" : order;
    return tag === "cells" ? "cells" : order;
  };
  if (say && isOffensive(say)) return { line: pick(["Guards! Off with the General's head!", "Such filth in my hall? Headsman!"], said), offline: true, sentence: "swore" };
  if (asked >= MAX_KING_ASKS) return own();
  const recent = history.filter((l) => l.who !== "court").slice(-10);
  const ask_ = opts.petition ? petitionOf(opts.petition)?.label : undefined;
  try {
    if (kingKnown !== false) {
      const res = await ask({ kind: "king", king: kingOf(state), war: warNow(state), say: say.slice(0, 200), history: recent, petition: ask_, event: opts.event?.slice(0, 200) });
      if (res.ok) {
        const data = (await res.json()) as { answer?: string; judge?: string };
        kingKnown = true;
        if (data.answer) {
          const r = readReply(data.answer);
          if (!r.tone && data.judge) r.tone = JUDGED[data.judge.toLowerCase()];
          r.tone = fairly(r.tone, say);
          if (r.line) return { ...r, offline: false, sentence: carried(r.sentence, r.line, r.tone) };
        }
      } else if (res.status === 400 || res.status === 404) kingKnown = false;
      else throw new Error(String(res.status));
    }
    if (kingKnown === false) {
      // The older function: the King speaks through the villagers' kind.
      const res = await ask({
        kind: "villager",
        villager: `${kingOf(state)} You are not a villager: you are the King, and the one talking to you is your General (call them "General", never "Chief"). Speak of the war and the kingdoms.`.slice(0, 400),
        town: warNow(state),
        say: (opts.event ? `(${opts.event}) ${say}` : say).slice(0, 160),
        history: recent.map((l) => ({ who: l.who === "general" ? "chief" : "them", text: l.text })),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { answer?: string };
      if (data.answer) {
        const line = data.answer.replace(/\bChief\b/g, "General");
        return { line, offline: false, sentence: carried(undefined, line) };
      }
    }
    throw new Error("empty");
  } catch {
    return own();
  }
}

// His words for something he didn't like (a defeat, a missed deadline), for
// the message on screen. At most one from Gemini every `REBUKE_GAP` ms;
// otherwise, or offline, the game's own line.
const REBUKE_GAP = 20000;
let rebukedAt = 0;
export async function kingRebukes(state: GameState, why: string, fallback: string): Promise<string> {
  if (Date.now() - rebukedAt < REBUKE_GAP) return fallback;
  rebukedAt = Date.now();
  const r = await talkToKing("", [], state, 0, { event: `${why}. You are displeased: tell the General so, in 1 or 2 short sentences.` });
  return r.offline || !r.line ? fallback : r.line;
}

function pick(options: string[], said: string[] = []) {
  const fresh = options.filter((o) => !said.includes(o));
  const from = fresh.length ? fresh : options;
  return from[Math.floor(Math.random() * from.length)];
}

// The game's own lines for the King, by what was said and how the war is going.
export function ownKingLine(state: GameState, say = "", said: string[] = [], event?: string): string {
  const g = state.general;
  const favour = g?.favour ?? 50;
  const order = generalOrder(state);
  const next = order ? `My order stands: ${order.title.toLowerCase()}.` : "Finish this war, General.";
  if (event && /executed|swore/i.test(event)) return pick(["Guards! Off with the General's head!", "Enough! Take this traitor to the headsman."], said);
  if (event && /cells/i.test(event)) return pick(["Guards! Take the General to the cells until they learn some manners.", "Enough of your tongue. Guards, to the cells with this one!"], said);
  if (event && !say) return pick(["I am not pleased, General. Not pleased at all.", `Is this how you serve me? ${next}`], said);
  const tone = say ? kingTone(say) : "plain";
  const run = g?.rudeRun ?? 0;
  if (tone === "insult" || tone === "insolent")
    return run >= 2
      ? pick(["Once more, General. Say it once more, and see where it gets you.", "My guards are listening, General. So am I. Choose your next words with care."], said)
      : pick(["You forget yourself, General. I am your King.", "Watch your tongue in my hall."], said);
  if (tone === "rude") return pick(["You do not make demands of your King.", "Mind your tone, General."], said);
  if (tone === "flatter")
    return (g?.sweet ?? 0) > GENERAL.words.sweetMost
      ? pick(["Enough honey, General. Flattery wins no wars.", "Do you take me for a fool? Less praise, more victories."], said)
      : pick(["Ha! You have a silver tongue, General. I like it.", "Well said. You may stay in my good graces, for now."], said);
  if (/gold|money|coin|pay|fund/i.test(say)) return pick([`Gold? Send a proper request to my treasurer, General: the war council has a page for it. ${next}`, "Every general wants gold. Win me battles, and the gold will follow."], said);
  if (/order|what.*do|next|plan|help/i.test(say)) return pick([`${next} ${order?.text ?? ""}`.trim(), `You know what I want, General. ${next}`], said);
  if (state.raid) return pick(["Their army is on our shore and you stand here talking? To the walls, General!", "Go! Drive them into the sea, and then come back to me."], said);
  if (favour >= 75) return pick([`Ha! The bards are already singing of you, General. ${next}`, `You have served me well. Do not stop now. ${next}`], said);
  if (favour >= 50) return pick([`The war goes well enough, General. Well enough is not a victory. ${next}`, `I am listening, General. But I would rather hear of a victory. ${next}`], said);
  if (favour >= 25) return pick([`My patience is thinning, General. ${next}`, `I gave you gold and soldiers, and what do I get? Excuses. ${next}`], said);
  return pick(["One more failure and I will find another general.", `You test me, General. Bring me a victory, or bring me your sword. ${next}`], said);
}

export const kingGreeting = (state: GameState) => `Ah, my General. Speak: how goes my war? ${generalOrder(state)?.text ?? ""}`.trim();
