"use client";

// An audience with the King (General mode), in his throne room. What the
// General says counts: swearing gets you executed on the spot, insults and
// insolence anger him more each time in a row (enough of them and he throws
// you in the cells), flattery pleases him until it's too much, and requests
// (gold, soldiers, more time...) are granted by how well you argue them, as
// his AI judges it (or the game itself, offline). His sentences are carried
// out in the room: the guards drag you off to the headsman, or throw you in
// a cell. The game waits meanwhile.
import { useEffect, useRef, useState } from "react";
import { GENERAL } from "@/game/content";
import { kingHears, kingMayPunish, kingSentence, kingTone, petition, petitionError, petitionOf, petitionQuality, titleName, type KingTone } from "@/game/engine";
import type { GameState } from "@/game/types";
import { useGame } from "@/components/civ/game-provider";
import { PixelIcon } from "@/components/civ/pixel-icon";
import { useHoldWorld, useWorldHeld } from "@/components/civ/cutscene/active";
import { useShot } from "./letterbox";
import { useGraphics } from "@/lib/graphics";
import { playSfx } from "@/lib/audio";
import { MAX_KING_ASKS, kingGreeting, kingRebukes, talkToKing, withoutOrder, type KingLine } from "@/lib/king-talk";
import { cn } from "@/lib/utils";
import { FavourBar } from "./general";
import { ENTRY_SECONDS, FATE, ThroneRoom, type ThroneFate, type ThroneMood } from "./throne-room";

const QUICK = [
  { label: "How goes the war?", say: "Your Majesty, how do you think the war is going?" },
  { label: "What should I do next?", say: "What would you have me do next, Your Majesty?" },
];

const BAD: KingTone[] = ["curse", "insult", "insolent", "rude"];

export function throneMood(state: GameState): ThroneMood {
  const g = state.general;
  if (!g) return "calm";
  const run = g.rudeRun ?? 0;
  if (g.favour < 20 || run >= 2) return "furious";
  if (g.favour < 45 || run >= 1) return "cross";
  return g.favour >= 75 ? "pleased" : "calm";
}

type Fate = { kind: "execute" | "cells"; final: boolean; commit: () => void };

export function KingAudience() {
  const { state, dispatch, setPanel, setAsking } = useGame();
  const fast = useGraphics() === "fast";
  useHoldWorld();
  const [lines, setLines] = useState<KingLine[]>(() => [{ who: "king", text: kingGreeting(state) }]);
  const [waiting, setWaiting] = useState(false);
  const [draft, setDraft] = useState("");
  const [offline, setOffline] = useState(false);
  const [asks, setAsks] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [entered, setEntered] = useState(false);
  const [fate, setFate] = useState<Fate | null>(null);
  const [fateStep, setFateStep] = useState(0);
  const latest = useRef(state);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    latest.current = state;
  });
  useEffect(() => {
    setAsking(true);
    playSfx("swell");
    const id = setTimeout(() => setEntered(true), ENTRY_SECONDS * 1000);
    return () => {
      clearTimeout(id);
      setAsking(false);
    };
  }, [setAsking]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (fate) return;
      if (e.key === "Escape") setPanel(null);
      if (!entered && (e.key === " " || e.key === "Enter")) setEntered(true);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [setPanel, entered, fate]);
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [lines, waiting]);
  // The sentence plays out: seized (a thud), then dragged off or thrown in
  // the cell (the door slams), then what it means.
  useEffect(() => {
    if (!fate) return;
    const at = (s: number, f: () => void) => setTimeout(f, s * 1000);
    const ids = [
      at(FATE.seize, () => {
        playSfx("boom");
        setFateStep(1);
      }),
      ...(fate.kind === "cells" ? [at(FATE.cut - 0.25, () => setFateStep(2)), at(FATE.slam, () => playSfx("boom"))] : [at(FATE.dragEnd - 0.8, () => setFateStep(2))]),
      at(fate.kind === "cells" ? FATE.slam + 0.9 : FATE.dragEnd + 0.4, () => {
        playSfx("dirge");
        setFateStep(3);
      }),
    ];
    return () => ids.forEach(clearTimeout);
  }, [fate]);

  const g = state.general;
  if (!g) return null;
  const mood: ThroneMood = fate ? "furious" : throneMood(state);
  const title = titleName(state);

  const say = async (typed: string) => {
    if (waiting || fate) return;
    const pid = chosen;
    const text = typed || (pid ? (petitionOf(pid)?.say ?? "") : "");
    if (!text) return;
    setChosen(null);
    const history = lines;
    const swore = kingTone(text) === "curse";
    setLines((l) => [...l, { who: "general", text: swore ? "(something unrepeatable)" : text }]);
    setWaiting(true);
    // His AI hears the words first and judges them as a person would (polite
    // disagreement is not rudeness; mocking his orders is). Swearing is caught
    // by the game at once. Offline, the game reads the words itself.
    const reply = await talkToKing(swore ? "(the General swears at you)" : text, history, latest.current, asks, {
      petition: pid && !swore ? pid : undefined,
      event: swore ? "The General just swore at you, in your own throne room. Order their execution." : undefined,
    });
    if (!reply.offline) setAsks((n) => n + 1);
    setOffline(reply.offline);
    const before = latest.current;
    const tone: KingTone = swore ? "curse" : (reply.tone ?? kingTone(text));
    // What his judgement does to his favour (and whether it is fatal).
    const heard = kingHears(before, text, tone);
    const ended = heard.phase !== "playing";
    const jailed = !ended && (heard.general?.cells ?? 0) > (before.general?.cells ?? 0);
    if (!ended) dispatch({ type: "kingWords", text, tone });
    const court = heard.log[0] !== before.log[0] && !ended && !jailed ? heard.log[0] : null;
    const extra: KingLine[] = [];
    let line = reply.line;
    let doom: Fate | null = null;
    if (ended) {
      // Executed (or the cells for good): if his words did not say so, he says it now.
      const execute = heard.lostTo === "treason";
      if (!swore && reply.sentence !== (execute ? "execute" : "cells")) line += execute ? " Guards! Take the General to the headsman!" : " Guards! Take the General to the cells, and lose the key.";
      doom = { kind: execute ? "execute" : "cells", final: true, commit: () => dispatch({ type: "kingWords", text, tone }) };
    } else if (jailed) {
      if (reply.sentence !== "cells") line += " Enough! Guards, take the General to the cells!";
      doom = { kind: "cells", final: false, commit: () => {} };
    } else if (reply.sentence && reply.sentence !== "swore" && !kingMayPunish(before, heard, tone)) {
      // He orders the cells over a question or one sharp word: the game
      // doesn't carry it out (only real insolence, after a run of it or when
      // he is already sick of you), so the order is taken out of his line.
      line = withoutOrder(line);
    } else if (reply.sentence) {
      // The King's own words pass a sentence: it is carried out.
      const kind = reply.sentence;
      const after = kingSentence(heard, kind);
      if (after !== heard) {
        const over = after.phase !== "playing";
        // Carried out once: now when you are let out again (serving your time
        // only closes the scene), or when the scene ends when it is for good.
        doom = { kind: over && after.lostTo === "treason" ? "execute" : "cells", final: over, commit: over ? () => dispatch({ type: "kingSentence", kind }) : () => {} };
        if (!over) dispatch({ type: "kingSentence", kind });
      }
    } else if (pid) {
      const q = BAD.includes(tone) ? 0 : (reply.verdict ?? petitionQuality(heard, pid, text));
      const after = petition(heard, pid, q);
      dispatch({ type: "petition", id: pid, quality: q });
      if (after.log[0] !== heard.log[0]) extra.push({ who: "court", text: after.log[0] });
    }
    setLines((l) => [...l, ...(court ? [{ who: "court" as const, text: court }] : []), { who: "king", text: line }, ...extra]);
    setWaiting(false);
    if (doom) {
      setFateStep(0);
      setTimeout(() => setFate(doom), 1400);
    }
  };

  const endFate = () => {
    if (!fate) return;
    fate.commit();
    if (!fate.final) setPanel(null);
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-[40] bg-black" data-testid="king-talk">
      <div className="absolute inset-0">
        <ThroneRoom mood={mood} fate={fate ? (fate.kind as ThroneFate) : null} skip={entered} fast={fast} />
      </div>
      {/* Film bars, the vignette, and the sentence's dark */}
      <div className="cine-vignette pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute inset-0">
        <div className={cn("cine-bar cine-bar-top", (!entered || fate) && "cine-bar-wide")} />
        <div className={cn("cine-bar cine-bar-bottom", (!entered || fate) && "cine-bar-wide")} />
      </div>
      {/* Seized: a flash. The cells: a hard cut to black, then the dungeon. */}
      {fate && fateStep === 1 && <div className="cine-flash pointer-events-none absolute inset-0" />}
      {fate && fateStep === 2 && fate.kind === "cells" && <div className="cine-cut pointer-events-none absolute inset-0 bg-black" />}
      {fate && fateStep >= 2 && fate.kind === "execute" && <div className="pointer-events-none absolute inset-0 bg-black transition-opacity duration-700" style={{ opacity: 0.92 }} />}

      {!entered && !fate && (
        <div className="absolute inset-x-0 top-[18vh] flex flex-col items-center text-center text-amber-100">
          <div className="cine-open-kicker font-pixel text-sm uppercase tracking-widest text-amber-300/90">An audience with</div>
          <div className="cine-open-title font-pixel text-4xl font-bold drop-shadow-lg md:text-5xl">King {g.king}</div>
          <div className="cine-open-sub mt-1 text-sm text-amber-100/80">{title ? `You enter as ${title}` : "Mind your words in his hall"}</div>
          <button type="button" onClick={() => setEntered(true)} className="pointer-events-auto mt-6 text-xs text-amber-100/70 underline" data-testid="king-skip">
            Skip (Space)
          </button>
        </div>
      )}

      {fate && fateStep >= 3 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center" data-testid="king-fate">
          <div className="cine-end-title font-pixel text-4xl font-bold text-red-200 md:text-5xl">
            {fate.kind === "execute" ? "Executed for treason" : fate.final ? "Left in the dungeon" : "Thrown in the cells"}
          </div>
          <div className="cine-end-sub mt-2 max-w-md text-sm text-amber-100/85">
            {fate.kind === "execute"
              ? `The guards drag you from King ${g.king}'s hall. A new general will fight his wars.`
              : fate.final
                ? "Three times in the cells. This time the key is thrown away."
                : `The King keeps this payday's pay, and the army loses its edge while you sit in the dark. ${(state.general?.cells ?? 0) >= 2 ? "Once more, and you stay here." : "You will be let out, but the third time, you stay here."}`}
          </div>
          <button type="button" onClick={endFate} className="cine-end-panel pixel-btn font-pixel mt-5 bg-amber-400 px-4 py-2 text-[#2b2119]" data-testid="king-fate-ok">
            {fate.final || fate.kind === "execute" ? "Accept your fate" : "Serve your time"}
          </button>
        </div>
      )}

      {entered && !fate && (
        <div className="absolute inset-x-2 bottom-[5vh] flex justify-center md:inset-x-auto md:right-4 md:top-[6vh] md:bottom-[6vh] md:w-[440px]">
          <div className="pixel-panel flex max-h-[62vh] w-full flex-col bg-[#f4ead7]/95 p-3 md:max-h-none">
            <div className="flex items-center gap-2">
              <PixelIcon name="crown" size={30} />
              <div className="min-w-0 flex-1">
                <div className="font-pixel text-base font-semibold">King {g.king}</div>
                <div className="flex items-center gap-2">
                  <div className="w-36">
                    <FavourBar favour={g.favour} />
                  </div>
                  <span className="font-num text-[10px] text-stone-600">{Math.round(g.favour)}/100</span>
                </div>
              </div>
              <button type="button" onClick={() => setPanel(null)} className="font-pixel text-sm text-stone-600 underline" data-testid="king-bye">
                Leave
              </button>
            </div>
            <div ref={scroller} className="mt-2 flex min-h-[5rem] flex-1 flex-col gap-1.5 overflow-y-auto pr-1" data-testid="king-lines" aria-live="polite">
              {lines.map((l, i) =>
                l.who === "court" ? (
                  <p key={i} className="self-center text-center text-[11px] italic text-stone-600" data-who="court">
                    {l.text}
                  </p>
                ) : (
                  <p
                    key={i}
                    className={
                      l.who === "king"
                        ? "max-w-[88%] self-start border-l-4 border-purple-500 bg-purple-50 px-2 py-1 text-sm text-[#2b2119]"
                        : "max-w-[80%] self-end bg-[#4a3b2e] px-2 py-1 text-sm text-white"
                    }
                    data-who={l.who}
                  >
                    {l.text}
                  </p>
                ),
              )}
              {waiting && (
                <p className="self-start px-2 py-1 text-sm text-stone-500" data-testid="king-waiting">
                  <span className="talk-dots">The King considers</span>
                </p>
              )}
            </div>
            <div className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-stone-600">Ask him for</div>
            <div className="mt-1 flex flex-wrap gap-1" data-testid="king-petitions">
              {GENERAL.petitions.map((p) => {
                const why = petitionError(state, p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={waiting || !!why}
                    title={why ?? "Pick it, then make your case (or just press Say)"}
                    onClick={() => setChosen(chosen === p.id ? null : p.id)}
                    className={cn("pixel-btn px-1.5 py-0.5 text-[11px] disabled:opacity-40", chosen === p.id ? "bg-amber-300" : "bg-white hover:bg-amber-50")}
                    data-testid={`petition-${p.id}`}
                  >
                    {p.label}
                  </button>
                );
              })}
              {QUICK.map((a) => (
                <button key={a.label} type="button" disabled={waiting} onClick={() => void say(a.say)} className="pixel-btn bg-white px-1.5 py-0.5 text-[11px] hover:bg-amber-50 disabled:opacity-50">
                  {a.label}
                </button>
              ))}
            </div>
            <form
              className="mt-2 flex gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                const text = draft.trim();
                if ((!text && !chosen) || waiting) return;
                setDraft("");
                void say(text);
              }}
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value.slice(0, 160))}
                placeholder={chosen ? `Make your case: ${petitionOf(chosen)?.label.toLowerCase()}...` : "Speak to the King..."}
                className="min-w-0 flex-1 border-2 border-[#2b2119] bg-white px-2 py-1 text-sm"
                data-testid="king-input"
                autoFocus
              />
              <button type="submit" disabled={waiting || (!draft.trim() && !chosen)} className="pixel-btn font-pixel bg-amber-400 px-3 py-1 text-sm text-[#2b2119] disabled:opacity-50">
                Say
              </button>
            </form>
            <p className="mt-1 text-[10px] text-stone-500">
              {offline && asks >= MAX_KING_ASKS
                ? "The King has heard enough for now; he answers in his usual way."
                : "Your words count. Flatter him (not too much), argue your requests well, and never swear: he executes on the spot. Insolence lands you in the cells."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// When he hears of something he doesn't like (a defeat, a missed deadline,
// soldiers deserting), he says so on screen, in his own words. It waits until
// nothing else is on screen (a battle, a film shot, his throne room), asks his
// AI for the words (a moment, with "..."), then stays a while; a click closes it.
export function KingRebuke() {
  const { state, panel } = useGame();
  const held = useWorldHeld();
  const shot = useShot();
  const r = state.general?.rebuke;
  // Opening a saved game: what he said before isn't news.
  const [first] = useState(() => r?.n ?? 0);
  const [gone, setGone] = useState(0);
  const [ai, setAi] = useState<{ n: number; line: string } | null>(null);
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  });
  const n = r && r.n > first ? r.n : 0;
  const busy = held || !!shot || panel === "king" || !!state.raid || !!state.assault || !!state.event;
  // His words, asked for as soon as he is displeased (ready by the time it shows).
  useEffect(() => {
    if (!n) return;
    const now = latest.current.general?.rebuke;
    if (!now) return;
    let alive = true;
    const fallback = setTimeout(() => alive && setAi((a) => (a && a.n === n ? a : { n, line: now.line })), 6000);
    void kingRebukes(latest.current, now.why, now.line).then((line) => {
      if (alive) setAi({ n, line });
    });
    return () => {
      alive = false;
      clearTimeout(fallback);
    };
  }, [n]);
  const visible = !!n && gone < n && !busy && !!state.general;
  // Once it shows: a sound, and it stays 12 s from when his words arrive.
  const ready = !!ai && ai.n === n;
  useEffect(() => {
    if (!visible || !ready) return;
    playSfx("event");
    const id = setTimeout(() => setGone(n), 12000);
    return () => clearTimeout(id);
  }, [visible, ready, n]);
  if (!visible || !r || !state.general) return null;
  return (
    <div className="pointer-events-auto fixed left-1/2 top-[14vh] z-[45] w-[min(92vw,460px)] -translate-x-1/2" data-testid="king-rebuke">
      {/* The dark panel (the light one turned the red title pale pink on cream). */}
      <button type="button" onClick={() => setGone(n)} style={{ borderColor: "#991b1b" }} className="pixel-panel-dark cine-end-panel flex w-full items-start gap-2 p-3 text-left">
        <PixelIcon name="crown" size={30} />
        <span className="min-w-0">
          <span className="font-pixel block text-sm font-semibold text-red-200">
            King {state.general.king} is displeased{r.change ? ` (favour ${r.change})` : ""}
          </span>
          <span className="block text-sm italic" data-testid="king-rebuke-line">
            {ready ? <>&ldquo;{ai!.line}&rdquo;</> : <span className="talk-dots">The King speaks</span>}
          </span>
        </span>
      </button>
    </div>
  );
}
