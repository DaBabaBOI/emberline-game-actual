"use client";

// The two war modes' screens. General: the King, his favour and orders, the
// war council (buy an army, declare war, attack) and an audience with the
// King. Independence: the three goals of a free people.

import { useEffect, useRef, useState } from "react";
import { FREE, GENERAL, MERCS, formatYear } from "@/game/content";
import {
  armsError,
  siegeCost,
  trainCost,
  warCost,
  drillCost,
  drillError,
  drillName,
  drillRank,
  generalNerve,
  generalStrength,
  upkeepOf,
  askKingError,
  coinName,
  conquestError,
  conquestOdds,
  declareWarError,
  freeGoals,
  generalOrder,
  kingdomArmy,
  kingdomInfo,
  kingdomRaidError,
  kingsGrant,
  kingsPay,
  mercCost,
  mercError,
  mercsOf,
  moodOf,
  raidOdds,
  raidParty,
  siegeError,
  trainError,
  warriorCap,
  warshipCost,
  warshipError,
  warshipName,
  warshipsOf,
  studied,
  studyError,
  archersOf,
  ridersOf,
} from "@/game/engine";
import type { KingdomId, Resources } from "@/game/types";
import type { IconId } from "@/game/sprites";
import { useGame } from "@/components/civ/game-provider";
import { PixelIcon } from "@/components/civ/pixel-icon";
import { useShot } from "./letterbox";
import { cn } from "@/lib/utils";
import { WeaponAgeBlock } from "./realms";
import { MAX_KING_ASKS, kingGreeting, talkToKing, type KingLine } from "@/lib/king-talk";

const COST_ICONS: Record<keyof Resources, IconId> = { wood: "log", stone: "rock", food: "meat", currency: "coin", knowledge: "bulb" };
function Cost({ cost }: { cost: Partial<Resources> }) {
  return (
    <span className="flex items-center gap-1.5 text-[11px]">
      {(Object.entries(cost) as [keyof Resources, number][]).map(([r, v]) => (
        <span key={r} className="flex items-center gap-0.5">
          <PixelIcon name={COST_ICONS[r]} size={12} />
          {v}
        </span>
      ))}
    </span>
  );
}

// How hard a fight looks to our scouts.
const looks = (odds: number) => (odds >= 85 ? "looks easy" : odds >= 60 ? "a fair fight" : odds >= 30 ? "hard" : "very hard");

function FavourBar({ favour }: { favour: number }) {
  const tone = favour >= 60 ? "bg-emerald-500" : favour >= 30 ? "bg-amber-400" : "bg-red-600";
  return (
    <div className="relative h-2.5 w-full border border-[#140e0a] bg-stone-300" title={`The King's favour: ${Math.round(favour)} of 100. At 0 you are dismissed.`}>
      <div className={cn("absolute inset-y-0 left-0 transition-all", tone)} style={{ width: `${Math.max(0, Math.min(100, favour))}%` }} />
    </div>
  );
}

// What the game is about, before the clock starts (the game waits).
export function ModeIntro() {
  const { state, dispatch } = useGame();
  const war = state.mode === "general" || state.mode === "free";
  const [open, setOpen] = useState(() => war && state.tick < 2);
  const shot = useShot();
  if (!open || !war || shot?.kind === "intro") return null;
  const close = () => {
    setOpen(false);
    dispatch({ type: "setSpeed", speed: 1 });
  };
  const g = state.general;
  return (
    <div className="pointer-events-auto fixed inset-0 z-[46] flex items-center justify-center bg-black/50 p-3" data-testid="mode-intro">
      <div className="pixel-panel w-[min(94vw,500px)] p-4">
        <h2 className="font-pixel flex items-center gap-2 text-2xl font-bold">
          <PixelIcon name={g ? "sword" : "scroll"} size={28} />
          {formatYear(state.year)}
        </h2>
        {g ? (
          <>
            <p className="mt-1 text-sm">
              King {g.king} has made you his General. His stewards feed and run the town: your work is the war. You have a war chest and {state.soldiers} soldiers, and he wants the two kingdoms across the sea, soon.
            </p>
            <ol className="font-pixel mt-3 flex flex-col gap-1 text-sm">
              <li>
                <span className="font-bold text-amber-700">1.</span> Spend his {coinName(state)} in the <b>War council</b>: train soldiers and drill them, arm them at the smithy, build warships and siege engines. Soldiers want wages each payday. Learn the arts of war in <b>War studies</b>.
              </li>
              <li>
                <span className="font-bold text-amber-700">2.</span> Follow his orders, one at a time. Each pays a reward.
              </li>
              <li>
                <span className="font-bold text-amber-700">3.</span> Declare war, then lead the raids and conquests yourself.
              </li>
            </ol>
            <p className="mt-2 text-xs text-stone-600">
              Victories please him and he pays more. Defeats, sitting idle and rude words anger him: an unhappy King pays half, a furious one pays nothing, and at no favour at all he throws you in the dungeon. Insult him when he already hates you and he has you executed. You can talk to him any time.
            </p>
          </>
        ) : (
          <>
            <p className="mt-1 text-sm">
              The Middle Ages are over. {state.nation ?? "Your people"} have a well-run city, and today they declare themselves free of the Crown across the sea. The Crown wants its colony back.
            </p>
            <ol className="font-pixel mt-3 flex flex-col gap-1 text-sm">
              {freeGoals(state).map((goal, i) => (
                <li key={goal.id} className="flex gap-2">
                  <span className="font-bold text-amber-700">{i + 1}.</span>
                  {goal.title}
                </li>
              ))}
            </ol>
            <p className="mt-2 text-xs text-stone-600">Reach all three at once and hold them for a little while to win your independence.</p>
          </>
        )}
        <button type="button" onClick={close} className="pixel-btn font-pixel mt-4 w-full bg-emerald-600 py-2 text-lg font-semibold text-white" data-testid="mode-start">
          {g ? "To war" : "Declare independence"}
        </button>
      </div>
    </div>
  );
}

// General mode, in the HUD: the King's favour, his order, and the way to the
// war council and to him.
export function GeneralCard() {
  const { state, setPanel } = useGame();
  const g = state.general;
  if (!g) return null;
  const order = generalOrder(state);
  const nextPay = Math.max(0, g.paidAt + GENERAL.payday - state.tick);
  return (
    <div className="pixel-panel pointer-events-auto w-full p-2.5 text-xs" data-testid="general-card">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="font-pixel flex items-center gap-1.5 text-sm font-semibold">
          <PixelIcon name="crown" size={18} />
          King {g.king}
        </span>
        <span className="font-num text-[11px] text-stone-600" title="Battles won and lost for him">
          {g.won} won · {g.lost} lost
        </span>
      </div>
      <FavourBar favour={g.favour} />
      <div className="mt-0.5 flex justify-between text-[10px] text-stone-600">
        <span>Favour {Math.round(g.favour)}/100</span>
        <span>
          Pays {kingsPay(g.favour)} in {Math.ceil((nextPay * 1.5) / Math.max(1, state.speed || 1))}s
        </span>
      </div>
      {order && (
        <div className="mt-1.5 border-l-4 border-amber-500 bg-amber-50 px-2 py-1" data-testid="general-order">
          <div className="font-pixel font-semibold">
            Order {g.order + 1}{g.order < GENERAL.orders.length ? `/${GENERAL.orders.length}` : ""}: {order.title}
          </div>
          <div className="text-[11px] italic text-stone-700">{order.text}</div>
          {order.reward > 0 && <div className="text-[10px] text-amber-800">Reward: {order.reward} {coinName(state)}</div>}
        </div>
      )}
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        <button type="button" onClick={() => setPanel("war")} className="pixel-btn font-pixel bg-red-800 px-2 py-1 text-sm text-white hover:bg-red-700" data-testid="open-war-council">
          War council
        </button>
        <button type="button" onClick={() => setPanel("king")} className="pixel-btn font-pixel bg-purple-800 px-2 py-1 text-sm text-white hover:bg-purple-700" data-testid="talk-king">
          Talk to the King
        </button>
      </div>
    </div>
  );
}

// Independence, in the HUD: the three goals and how each is going.
export function FreeGoalsLine() {
  const { state } = useGame();
  const [openId, setOpenId] = useState<string | null>(null);
  const goals = freeGoals(state);
  const open = goals.find((goal) => goal.id === openId);
  const held = state.free?.held ?? 0;
  return (
    <div className="flex w-full flex-col gap-1" data-testid="free-goals">
      <div className="pixel-panel-dark font-pixel pointer-events-auto flex flex-col gap-0.5 px-2 py-1.5 text-xs">
        {goals.map((goal) => (
          <button
            key={goal.id}
            type="button"
            onClick={() => setOpenId(openId === goal.id ? null : goal.id)}
            className={cn("flex items-center gap-1.5 px-1 py-0.5 text-left hover:bg-white/10", openId === goal.id && "bg-white/15")}
            data-testid={`free-goal-${goal.id}`}
          >
            <span className={cn("inline-block h-3 w-3 shrink-0 border-2", goal.done ? "border-emerald-300 bg-emerald-400" : "border-white/60")} />
            <span className={cn("flex-1", goal.done && "text-emerald-300")}>{goal.title}</span>
            <span className="text-[10px] text-white/70">{goal.status}</span>
          </button>
        ))}
        {held > 0 && <div className="px-1 text-[10px] text-amber-300">All three held: {Math.round((held / FREE.hold) * 100)}%</div>}
      </div>
      {open && (
        <button type="button" onClick={() => setOpenId(null)} className="pixel-panel font-pixel pointer-events-auto px-3 py-2 text-left text-xs">
          <span className="font-semibold">{open.title}: </span>
          {open.how}
        </button>
      )}
    </div>
  );
}

function Buy({ label, detail, cost, error, onClick, testId }: { label: string; detail?: string; cost: Partial<Resources>; error: string | null; onClick: () => void; testId: string }) {
  return (
    <button
      type="button"
      disabled={!!error}
      onClick={onClick}
      title={error ?? detail}
      className="pixel-btn flex items-center justify-between gap-2 bg-white px-2 py-1 text-left text-xs hover:bg-amber-50 disabled:opacity-45"
      data-testid={testId}
    >
      <span className="min-w-0">
        <span className="font-semibold">{label}</span>
        {error ? <span className="block text-[10px] text-red-800">{error}</span> : detail && <span className="block text-[10px] text-stone-500">{detail}</span>}
      </span>
      <Cost cost={cost} />
    </button>
  );
}

// The war council: the treasury, what to buy, and whom to fight.
export function WarCouncilPanel() {
  const { state, dispatch, setPanel } = useGame();
  const g = state.general;
  if (!g) return null;
  const coins = coinName(state);
  const party = raidParty(state);
  // The ones still free first, nearest first; then those already ours.
  const kingdoms = (Object.keys(state.kingdoms ?? {}) as KingdomId[]).sort(
    (a, b) => Number(!!state.kingdoms![a].conquered) - Number(!!state.kingdoms![b].conquered) || kingdomInfo(state, a).ring - kingdomInfo(state, b).ring,
  );
  const ask = askKingError(state);
  return (
    <div className="pointer-events-auto absolute inset-0 z-[27] flex items-center justify-center bg-black/35" data-testid="war-council">
      <div className="pixel-panel max-h-[90vh] w-[min(96vw,720px)] overflow-y-auto p-4 text-xs md:text-sm">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-pixel flex items-center gap-2 text-lg font-bold">
            <PixelIcon name="sword" size={22} />
            War council
          </h3>
          <button type="button" onClick={() => setPanel(null)} className="font-pixel text-sm underline" data-testid="war-council-close">
            Close
          </button>
        </div>

        {/* The treasury and the King's purse. */}
        <div className="mb-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <div className="font-pixel text-base font-semibold">
              Treasury: {Math.floor(state.resources.currency)} {coins}
            </div>
            <FavourBar favour={g.favour} />
            <div className="mt-0.5 text-[11px] text-stone-600">
              King {g.king}&apos;s favour: {Math.round(g.favour)}/100. He pays {kingsPay(g.favour)} {coins} every {Math.round((GENERAL.payday * 1.5) / 60)} minutes or so
            {g.favour < GENERAL.temper.nothing ? " (nothing at all: he is furious)" : g.favour < GENERAL.temper.stingy ? " (half: he is unhappy with you)" : ""}. At 0 he throws you in the dungeon.
            </div>
          </div>
          <button
            type="button"
            disabled={!!ask}
            onClick={() => dispatch({ type: "askKing" })}
            title={ask ?? `He sends ${kingsGrant(state)} ${coins}, but asking costs ${GENERAL.ask.cost} favour`}
            className="pixel-btn font-pixel bg-amber-400 px-3 py-2 text-sm text-[#2b2119] disabled:opacity-45"
            data-testid="ask-king"
          >
            Ask for {coins}
            <span className="block text-[10px] font-normal">{ask ?? `+${kingsGrant(state)}, −${GENERAL.ask.cost} favour`}</span>
          </button>
        </div>

        {/* The army we have. */}
        <p className="mb-2 text-[11px] text-stone-700" data-testid="war-army">
          Our army: {state.soldiers} of {warriorCap(state)} soldiers, {drillName(state).toLowerCase()} ({archersOf(state)} archers, {ridersOf(state)} riders)
          {mercsOf(state) ? `, ${mercsOf(state)} mercenaries` : ""}, {warshipsOf(state)} warships, {g.siege} siege engines. More War Camps and castles make room for more.
        </p>
        <WeaponAgeBlock />

        {/* Training: drill makes veterans; the armoury arms them all. */}
        <h4 className="font-pixel mb-1 font-semibold">Training</h4>
        <div className="mb-3 border-2 border-[#140e0a] bg-white/60 p-2" data-testid="war-training">
          <div className="flex items-center justify-between gap-2">
            <span className="font-pixel font-semibold" data-testid="war-drill-rank">
              {drillName(state)}
            </span>
            <span className="text-[11px] text-stone-600">
              +{Math.round((generalStrength(state) - 1) * 100)}% strength · {Math.round((1 - generalNerve(state)) * 100)}% steadier
            </span>
          </div>
          <div className="mt-1 flex gap-0.5" title={`Drill ${Math.round(g.drill ?? 0)} of 100`}>
            {GENERAL.drill.ranks.map((r, i) => (
              <div key={r} className="relative h-2 flex-1 border border-[#140e0a] bg-stone-300">
                <div
                  className={cn("absolute inset-y-0 left-0", i < drillRank(state) ? "bg-emerald-600" : "bg-amber-400")}
                  style={{ width: `${Math.max(0, Math.min(100, (((g.drill ?? 0) - i * GENERAL.drill.per) / GENERAL.drill.per) * 100))}%` }}
                />
              </div>
            ))}
          </div>
          <p className="mt-1 text-[10px] text-stone-500">Drills and won battles make veterans. New recruits are raw and lower it a little. Wages: {upkeepOf(state)} {coins} each payday; unpaid, some desert.</p>
          <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2">
            <Buy label="Drill the army" detail={`+${GENERAL.drill.gain} drill for everyone`} cost={drillCost(state)} error={drillError(state)} onClick={() => dispatch({ type: "drillArmy" })} testId="drill-army" />
          </div>
          <h5 className="font-pixel mt-2 mb-1 text-xs font-semibold">Armoury</h5>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {GENERAL.armoury.map((a) =>
              g.arms?.includes(a.id) ? (
                <div key={a.id} className="flex items-center justify-between border-2 border-emerald-700 bg-emerald-50 px-2 py-1 text-xs" data-testid={`arms-${a.id}`}>
                  <span className="font-semibold">{a.name}</span>
                  <span className="text-[10px] text-emerald-800">made</span>
                </div>
              ) : (
                <Buy
                  key={a.id}
                  label={a.name}
                  detail={`${a.detail}: ${[a.strength ? `+${Math.round(a.strength * 100)}% strength` : "", a.nerve ? `${Math.round(a.nerve * 100)}% steadier` : ""].filter(Boolean).join(", ")}`}
                  cost={warCost(state, a.cost)}
                  error={armsError(state, a.id)}
                  onClick={() => dispatch({ type: "buyArms", id: a.id })}
                  testId={`arms-${a.id}`}
                />
              ),
            )}
          </div>
        </div>

        <h4 className="font-pixel mb-1 font-semibold">Buy</h4>
        <div className="mb-3 grid gap-1.5 sm:grid-cols-2">
          <Buy label="Train a soldier" detail="A spearman, trained at a War Camp" cost={trainCost("warrior", state)} error={trainError(state, "warrior")} onClick={() => dispatch({ type: "train", kind: "warrior" })} testId="buy-warrior" />
          <Buy
            label="Train 5 soldiers"
            detail="Five spearmen at once"
            cost={{ currency: (trainCost("warrior", state).currency ?? 0) * 5 }}
            error={trainError(state, "warrior") ?? (warriorCap(state) - state.soldiers < 5 ? "No room for five more" : state.resources.currency < (trainCost("warrior", state).currency ?? 0) * 5 ? "Not enough to pay for it" : null)}
            onClick={() => {
              for (let i = 0; i < 5; i++) dispatch({ type: "train", kind: "warrior" });
            }}
            testId="buy-warrior-5"
          />
          <Buy label="Train an archer" detail="Strong behind walls" cost={trainCost("archer", state)} error={trainError(state, "archer")} onClick={() => dispatch({ type: "train", kind: "archer" })} testId="buy-archer" />
          <Buy label="Train a rider" detail="Fast, and hits hard in a charge" cost={trainCost("rider", state)} error={trainError(state, "rider")} onClick={() => dispatch({ type: "train", kind: "rider" })} testId="buy-rider" />
          <Buy
            label={`Hire ${MERCS.band} mercenaries`}
            detail={`They fight for a few minutes, then go. They need no War Camp.`}
            cost={mercCost(state)}
            error={mercError(state)}
            onClick={() => dispatch({ type: "hireMercs" })}
            testId="buy-mercs"
          />
          <Buy label={`Build a ${warshipName(state).toLowerCase()}`} detail="Sinks raiders at sea, and sails with our attacks" cost={warshipCost(state)} error={warshipError(state)} onClick={() => dispatch({ type: "buildWarship" })} testId="buy-warship" />
          <Buy
            label="Build a siege engine"
            detail={`+${Math.round(GENERAL.siege.boost * (studied(state, "siegecraft") ? 1.5 : 1) * 100)}% at their walls in the next conquest (used up)`}
            cost={siegeCost(state)}
            error={siegeError(state)}
            onClick={() => dispatch({ type: "buySiege" })}
            testId="buy-siege"
          />
        </div>

        <h4 className="font-pixel mb-1 font-semibold">War</h4>
        <div className="grid gap-2 sm:grid-cols-2">
          {kingdoms.map((id) => {
            const k = state.kingdoms![id];
            const info = kingdomInfo(state, id);
            const atWar = g.war.includes(id);
            const declare = declareWarError(state, id);
            const raid = kingdomRaidError(state, id);
            const conquest = conquestError(state, id);
            return (
              <div key={id} className="border-2 border-[#140e0a] bg-white/60 p-2" data-testid={`war-${id}`}>
                <div className="font-pixel flex items-center justify-between font-semibold">
                  <span className="flex items-center gap-1.5 capitalize">
                    <span className="inline-block h-3 w-3 border border-[#140e0a]" style={{ background: info.sail }} />
                    {info.name.replace(/^the /, "")}
                  </span>
                  <span className={cn("px-1.5 text-[11px] text-white", k.conquered ? "bg-[#5b6f8a]" : atWar ? "bg-red-800" : "bg-stone-500")}>{k.conquered ? "ours" : atWar ? "at war" : moodOf(k.mood)}</span>
                </div>
                {!k.conquered && <p className="mb-1 text-[11px] text-stone-700">Army: about {kingdomArmy(state, id)}.</p>}
                {!k.conquered && !atWar && (
                  <button
                    type="button"
                    disabled={!!declare}
                    onClick={() => dispatch({ type: "declareWar", kingdom: id })}
                    className="pixel-btn font-pixel mb-1 w-full bg-red-700 px-2 py-1 text-white disabled:opacity-45"
                    data-testid={`declare-${id}`}
                  >
                    Declare war
                  </button>
                )}
                {!k.conquered && atWar && (
                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      disabled={!!raid}
                      onClick={() => {
                        dispatch({ type: "assault", kingdom: id, mode: "raid" });
                        setPanel(null);
                      }}
                      className="pixel-btn flex justify-between bg-red-800 px-2 py-1 text-left text-white disabled:opacity-45"
                      data-testid={`war-raid-${id}`}
                    >
                      <span>Raid them</span>
                      <span className="text-[11px]">{raid ?? `${party.sent} go · ${looks(Math.round(raidOdds(state, id) * 100))}`}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!!conquest}
                      onClick={() => {
                        dispatch({ type: "assault", kingdom: id, mode: "conquer" });
                        setPanel(null);
                      }}
                      className="pixel-btn flex justify-between bg-[#3b0d0d] px-2 py-1 text-left text-white disabled:opacity-45"
                      data-testid={`war-conquer-${id}`}
                    >
                      <span>Conquer them</span>
                      <span className="text-[11px]">{conquest ?? `all ${state.soldiers} · ${looks(Math.round(conquestOdds(state, id) * 100))}`}</span>
                    </button>
                  </div>
                )}
                {k.conquered && <p className="text-[11px] text-emerald-800">Taken for the King. They pay tribute now.</p>}
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[10px] text-stone-500">
          A raid weakens their army and brings back loot; a conquest takes their island, but many fall at their walls. At war, their armies land on our shore too.
        </p>
      </div>
    </div>
  );
}

// General mode's own advancements: war studies, paid from the war chest.
export function WarStudiesPanel() {
  const { state, dispatch, setPanel } = useGame();
  const g = state.general;
  if (!g) return null;
  const coins = coinName(state);
  return (
    <div className="pointer-events-auto absolute inset-0 z-[27] flex items-center justify-center bg-black/35" data-testid="war-studies">
      <div className="pixel-panel max-h-[90vh] w-[min(96vw,620px)] overflow-y-auto p-4 text-xs md:text-sm">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-pixel flex items-center gap-2 text-lg font-bold">
            <PixelIcon name="sword" size={22} />
            War studies
          </h3>
          <button type="button" onClick={() => setPanel(null)} className="font-pixel text-sm underline" data-testid="war-studies-close">
            Close
          </button>
        </div>
        <p className="mb-2 text-[11px] text-stone-600">
          The King&apos;s scholars study only war for you. Each study is paid once from the war chest ({Math.floor(state.resources.currency)} {coins}) and lasts the whole war.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {GENERAL.studies.map((x) => {
            const done = !!g.studied?.includes(x.id);
            const err = studyError(state, x.id);
            return (
              <Buy
                key={x.id}
                label={done ? `${x.name} (done)` : x.name}
                detail={x.detail}
                cost={done ? {} : { currency: x.cost }}
                error={done ? null : err}
                onClick={() => !done && dispatch({ type: "study", id: x.id })}
                testId={`study-${x.id}`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

const KING_ASKS = [
  { label: "How goes the war?", say: "Your Majesty, how do you think the war is going?" },
  { label: "What should I do next?", say: "What would you have me do next, Your Majesty?" },
  { label: "Boast of a victory", say: "Your Majesty, our soldiers fought bravely for you!" },
];

// An audience with the King (the game waits).
export function KingTalk() {
  const { state, dispatch, setPanel, setAsking } = useGame();
  const [lines, setLines] = useState<KingLine[]>(() => [{ who: "king", text: kingGreeting(state) }]);
  const [waiting, setWaiting] = useState(false);
  const [draft, setDraft] = useState("");
  const [offline, setOffline] = useState(false);
  const [asks, setAsks] = useState(0);
  const latest = useRef(state);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    latest.current = state;
  });
  useEffect(() => {
    setAsking(true);
    return () => setAsking(false);
  }, [setAsking]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && setPanel(null);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [setPanel]);
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [lines, waiting]);
  const g = state.general;
  if (!g) return null;

  const say = async (text: string) => {
    if (waiting || !text) return;
    const history = lines;
    setLines((l) => [...l, { who: "general", text }]);
    // What you say counts: insults anger him, respect and real victories please him.
    dispatch({ type: "kingWords", text });
    setWaiting(true);
    const reply = await talkToKing(text, history, latest.current, asks);
    if (!reply.offline) setAsks((n) => n + 1);
    setOffline(reply.offline);
    setLines((l) => [...l, { who: "king", text: reply.line }]);
    setWaiting(false);
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-[40] flex items-end justify-center bg-black/40 p-3 md:items-center" data-testid="king-talk">
      <div className="pixel-panel flex max-h-[86vh] w-[min(94vw,480px)] flex-col p-4">
        <div className="flex items-center gap-2">
          <PixelIcon name="crown" size={36} />
          <div className="min-w-0">
            <div className="font-pixel text-lg font-semibold">King {g.king}</div>
            <div className="w-40">
              <FavourBar favour={g.favour} />
            </div>
          </div>
          <button type="button" onClick={() => setPanel(null)} className="font-pixel ml-auto text-sm text-stone-600 underline" data-testid="king-bye">
            Leave
          </button>
        </div>
        <div ref={scroller} className="mt-3 flex min-h-[6rem] flex-col gap-1.5 overflow-y-auto pr-1" data-testid="king-lines" aria-live="polite">
          {lines.map((l, i) => (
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
          ))}
          {waiting && (
            <p className="self-start px-2 py-1 text-sm text-stone-500" data-testid="king-waiting">
              <span className="talk-dots">The King considers</span>
            </p>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {KING_ASKS.map((a) => (
            <button key={a.label} type="button" disabled={waiting} onClick={() => void say(a.say)} className="pixel-btn bg-white px-2 py-1 text-xs hover:bg-amber-50 disabled:opacity-50">
              {a.label}
            </button>
          ))}
        </div>
        <form
          className="mt-2 flex gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            const text = draft.trim();
            if (!text || waiting) return;
            setDraft("");
            void say(text);
          }}
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, 160))}
            placeholder="Speak to the King..."
            className="min-w-0 flex-1 border-2 border-[#2b2119] bg-white px-2 py-1 text-sm"
            data-testid="king-input"
          />
          <button type="submit" disabled={waiting || !draft.trim()} className="pixel-btn font-pixel bg-amber-400 px-3 py-1 text-sm text-[#2b2119] disabled:opacity-50">
            Say
          </button>
        </form>
        <p className="mt-1 text-[10px] text-stone-500">
          {offline && asks >= MAX_KING_ASKS ? "The King has heard enough for now; he answers in his usual way." : "Mind your words: insults anger him (and a furious King hangs traitors), respect pleases him a little, and only victories please him a lot."}
        </p>
      </div>
    </div>
  );
}

