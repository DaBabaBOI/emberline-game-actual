// Talking to the King (General mode): who he is, how his war is going in a
// few lines, and a line of his back. His words come from Gemini through the
// same Edge Function as Elder Ama and the villagers (kind: "king"). Until
// that function has been redeployed with the King in it, his lines go through
// the villagers' kind, with him described as the speaker; offline, when it's
// busy, or after a long talk, he falls back to lines of the game's own. The
// Gemini key never comes here: it stays a secret of the Edge Function.
import { formatYear } from "@/game/content";
import { archersOf, generalOrder, kingdomArmy, kingdomName, mercsOf, ridersOf, warshipsOf } from "@/game/engine";
import type { GameState, KingdomId } from "@/game/types";
import { isOffensive } from "./names";
import { PUBLISHABLE_KEY, SUPABASE_URL } from "./online";

const FUNCTION = "clever-endpoint";
// The most lines the King speaks from Gemini in one audience (then his own).
export const MAX_KING_ASKS = 10;

export type KingLine = { who: "general" | "king"; text: string };

const favourWord = (f: number) => (f >= 75 ? "very pleased with the General" : f >= 50 ? "fairly pleased" : f >= 25 ? "displeased and impatient" : "furious, close to dismissing the General");

export function kingOf(state: GameState) {
  const g = state.general;
  return `You are King ${g?.king ?? "Aldric"}, ruler of ${state.nation ?? "the realm"}, a proud medieval king who wants victories. The player is your General, who fights your wars for you. Right now you are ${favourWord(g?.favour ?? 50)}.`;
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
    if (o) lines.push(`The King's current order: ${o.title}.`);
  }
  for (const id of Object.keys(state.kingdoms ?? {}) as KingdomId[]) {
    const k = state.kingdoms![id];
    const name = kingdomName(state, id);
    lines.push(k.conquered ? `${name}: conquered, ours now.` : `${name}: ${g?.war.includes(id) ? "at war with us" : k.treaty ? "at peace (treaty)" : "not at war"}, army of about ${kingdomArmy(state, id)}.`);
  }
  if (state.raid) lines.push(`An enemy army of ${state.raid.strength} is landing on our shore right now!`);
  if (state.assault) lines.push("Our army is at sea, attacking an enemy island right now.");
  if (state.log.length) lines.push(`Lately: ${state.log.slice(0, 3).join(" | ")}`);
  return lines.join("\n").slice(0, 1500);
}

// Whether the Edge Function knows the King yet (once we know, we stop asking it).
let kingKnown: boolean | null = null;

async function ask(body: object): Promise<Response> {
  return fetch(`${SUPABASE_URL}/functions/v1/${FUNCTION}`, {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    headers: { apikey: PUBLISHABLE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

// A line of the King's back to what the General said ("" = the audience begins).
export async function talkToKing(say: string, history: KingLine[], state: GameState, asked: number): Promise<{ line: string; offline: boolean }> {
  const said = history.filter((l) => l.who === "king").map((l) => l.text);
  if (say && isOffensive(say)) return { line: pick(["Mind your tongue in my hall, General.", "Speak to your King with respect, General."], said), offline: true };
  if (asked >= MAX_KING_ASKS) return { line: ownKingLine(state, say, said), offline: true };
  const recent = history.slice(-6);
  try {
    if (kingKnown !== false) {
      const res = await ask({ kind: "king", king: kingOf(state), war: warNow(state), say: say.slice(0, 200), history: recent });
      if (res.ok) {
        const data = (await res.json()) as { answer?: string };
        kingKnown = true;
        if (data.answer) return { line: data.answer, offline: false };
      } else if (res.status === 400 || res.status === 404) kingKnown = false;
      else throw new Error(String(res.status));
    }
    if (kingKnown === false) {
      // The older function: the King speaks through the villagers' kind.
      const res = await ask({
        kind: "villager",
        villager: `${kingOf(state)} You are not a villager: you are the King, and the one talking to you is your General (call them "General", never "Chief"). Speak of the war and the kingdoms.`,
        town: warNow(state),
        say: say.slice(0, 160),
        history: recent.map((l) => ({ who: l.who === "general" ? "chief" : "them", text: l.text })),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { answer?: string };
      if (data.answer) return { line: data.answer.replace(/\bChief\b/g, "General"), offline: false };
    }
    throw new Error("empty");
  } catch {
    return { line: ownKingLine(state, say, said), offline: true };
  }
}

function pick(options: string[], said: string[] = []) {
  const fresh = options.filter((o) => !said.includes(o));
  const from = fresh.length ? fresh : options;
  return from[Math.floor(Math.random() * from.length)];
}

// The game's own lines for the King, by how the war is going.
export function ownKingLine(state: GameState, say = "", said: string[] = []): string {
  const g = state.general;
  const favour = g?.favour ?? 50;
  const order = generalOrder(state);
  const next = order ? `My order stands: ${order.title.toLowerCase()}.` : "Finish this war, General.";
  if (/gold|money|coin|pay|fund/i.test(say)) return pick([`Gold? Send a proper request to my treasurer, General: the war council has a page for it. ${next}`, "Every general wants gold. Win me battles, and the gold will follow."], said);
  if (/order|what.*do|next|plan|help/i.test(say)) return pick([`${next} ${order?.text ?? ""}`.trim(), `You know what I want, General. ${next}`], said);
  if (state.raid) return pick(["Their army is on our shore and you stand here talking? To the walls, General!", "Go! Drive them into the sea, and then come back to me."], said);
  if (favour >= 75) return pick([`Ha! The bards are already singing of you, General. ${next}`, `You have served me well. Do not stop now. ${next}`], said);
  if (favour >= 50) return pick([`The war goes well enough, General. Well enough is not a victory. ${next}`, `I am listening, General. But I would rather hear of a victory. ${next}`], said);
  if (favour >= 25) return pick([`My patience is thinning, General. ${next}`, `I gave you gold and soldiers, and what do I get? Excuses. ${next}`], said);
  return pick(["One more failure and I will find another general.", `You test me, General. Bring me a victory, or bring me your sword. ${next}`], said);
}

export const kingGreeting = (state: GameState) => `Ah, my General. Speak: how goes my war? ${generalOrder(state)?.text ?? ""}`.trim();
