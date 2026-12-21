"use client";

// The two war modes' screens. General: the King, his favour and orders, the
// war council (buy an army, declare war, attack) and an audience with the
// King. Independence: the three goals of a free people.

import { useState } from "react";
import { COUP, FREE, GENERAL, MERCS, formatYear } from "@/game/content";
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
  kingdomFleet,
  kingdomName,
  pactOf,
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
  orderDueIn,
  orderReward,
  titleName,
  answerCost,
  calmCost,
  calmError,
  dukeOf,
  garrisonError,
  giftCost,
  giftError,
  haltOf,
  overlordOf,
  plotChoiceError,
  relieveError,
  relieveOdds,
  treatyError,
  unrestRate,
  allyCost,
  conspiracyOf,
  conspireError,
  coupError,
  coupOdds,
  royalGuard,
  swayCost,
  swayError,
  ageNeed,
  foeAge,
  weaponAge,
  weaponAgeName,
} from "@/game/engine";
import type { KingdomId, Resources } from "@/game/types";
import type { IconId } from "@/game/sprites";
import { useGame } from "@/components/civ/game-provider";
import { PixelIcon } from "@/components/civ/pixel-icon";
import { useShot } from "./letterbox";
import { cn } from "@/lib/utils";
import { WeaponAgeBlock } from "./realms";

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

export function FavourBar({ favour }: { favour: number }) {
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
  const { state, dispatch, setPanel } = useGame();
  const g = state.general;
  if (!g) return null;
  const order = generalOrder(state);
  const nextPay = Math.max(0, g.paidAt + GENERAL.payday - state.tick);
  const due = orderDueIn(state);
  const title = titleName(state);
  // We took the throne: no King to please now.
  if (g.crowned)
    return (
      <div className="pixel-panel pointer-events-auto w-full p-2.5 text-xs" data-testid="general-card">
        <span className="font-pixel flex items-center gap-1.5 text-sm font-semibold">
          <PixelIcon name="crown" size={18} />
          You rule
        </span>
        <p className="mt-1 text-[11px] text-stone-700">King {g.king} has fled. The kingdom, its war chest and its wars are yours now.</p>
        <button type="button" onClick={() => setPanel("war")} className="pixel-btn font-pixel mt-2 w-full bg-red-800 px-2 py-1 text-sm text-white hover:bg-red-700" data-testid="open-war-council">
          War council
        </button>
      </div>
    );
  return (
    <div className="pixel-panel pointer-events-auto w-full p-2.5 text-xs" data-testid="general-card">
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="font-pixel flex items-center gap-1.5 text-sm font-semibold">
          <PixelIcon name="crown" size={18} />
          King {g.king}
        </span>
        {title && <span className="text-[10px] italic text-stone-600">{title}</span>}
        <span className="font-num text-[11px] text-stone-600" title="Battles won and lost for him">
          {g.won} won · {g.lost} lost
        </span>
      </div>
      <FavourBar favour={g.favour} />
      <div className="mt-0.5 flex justify-between text-[10px] text-stone-600">
        <span>Favour {Math.round(g.favour)}/100</span>
        <span>
          Pays {kingsPay(g.favour, state)} in {Math.ceil((nextPay * 1.5) / Math.max(1, state.speed || 1))}s
        </span>
      </div>
      {order && (
        <div className="mt-1.5 border-l-4 border-amber-500 bg-amber-50 px-2 py-1" data-testid="general-order">
          <div className="font-pixel font-semibold">
            Order {g.order + 1}{g.order < GENERAL.orders.length ? `/${GENERAL.orders.length}` : ""}: {order.title}
          </div>
          <div className="text-[11px] italic text-stone-700">{order.text}</div>
          <div className="flex justify-between gap-2 text-[10px]">
            {order.reward > 0 && (
              <span className="text-amber-800" title="More when the King is pleased with you (and if you talked him into more)">
                Reward: {orderReward(state)} {coinName(state)}
              </span>
            )}
            {due !== null && (
              <span className={cn("font-num", due < 150 ? "font-semibold text-red-700" : "text-stone-600")} data-testid="order-due" title="Late, and the King is angry (and gives you less time for the next one)">
                Due in {Math.ceil((due * 1.5) / Math.max(1, state.speed || 1))}s
              </span>
            )}
          </div>
        </div>
      )}
      <LateNotices state={state} dispatch={dispatch} openWar={() => setPanel("war")} />
      <ArmsLine state={state} openWar={() => setPanel("war")} />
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

// Our weapons and theirs, at a glance (the armourers are in the War council).
function ArmsLine({ state, openWar }: { state: Game["state"]; openWar: () => void }) {
  if (!state.realms) return null;
  const ours = weaponAge(state);
  const theirs = foeAge(state);
  const r = state.realms;
  const done = Math.min(1, r.work / ageNeed(ours, state));
  return (
    <button
      type="button"
      onClick={openWar}
      className="mt-1.5 block w-full border border-[#140e0a]/40 bg-white/50 px-2 py-1 text-left text-[10px] hover:bg-white/80"
      title="Our weapon age and the enemy's. Open the War council to hurry the armourers."
      data-testid="arms-line"
    >
      <span className="flex justify-between gap-2">
        <span>
          Ours: <b>{weaponAgeName(ours)}</b>
        </span>
        <span className={cn(theirs > ours ? "font-semibold text-red-700" : theirs === ours ? "text-amber-800" : "text-stone-600")}>
          Enemy: <b>{weaponAgeName(theirs)}</b>
        </span>
      </span>
      <span className="mt-0.5 block h-1 bg-stone-300" aria-label="Armourers' progress">
        <span className="block h-full bg-amber-500" style={{ width: `${Math.round(done * 100)}%` }} />
      </span>
    </button>
  );
}

// The late game on the King's card: what holds the army back, a plot or an
// accusation at court (with our choices), a siege, and lands close to revolt.
type Game = ReturnType<typeof useGame>;
function LateNotices({ state, dispatch, openWar }: { state: Game["state"]; dispatch: Game["dispatch"]; openWar: () => void }) {
  const g = state.general!;
  const halt = haltOf(state);
  const secs = (ticks: number) => Math.ceil((ticks * 1.5) / Math.max(1, state.speed || 1));
  const sieges = (Object.keys(state.kingdoms ?? {}) as KingdomId[]).filter((id) => state.kingdoms![id].conquered && state.kingdoms![id].siege);
  const restless = (Object.keys(state.kingdoms ?? {}) as KingdomId[]).filter((id) => state.kingdoms![id].conquered && (state.kingdoms![id].unrest ?? 0) >= 60);
  const choice = (id: "warn" | "join" | "stay" | "answer" | "ignore", label: string, tone: string, title?: string) => (
    <button type="button" disabled={!!plotChoiceError(state, id)} onClick={() => dispatch({ type: "plotChoice", choice: id })} className={cn("pixel-btn px-1.5 py-1 text-[11px] text-white disabled:opacity-45", tone)} title={title} data-testid={`plot-${id}`}>
      {label}
    </button>
  );
  return (
    <>
      {halt && (
        <div className="mt-1.5 border-l-4 border-sky-700 bg-sky-50 px-2 py-1 text-[11px]" data-testid="general-halt">
          <span className="font-semibold">{halt.why}.</span> No attacks for {secs(halt.until - state.tick)}s.
        </div>
      )}
      {g.plot && (
        <div className="mt-1.5 border-l-4 border-purple-800 bg-purple-50 px-2 py-1 text-[11px]" data-testid="general-plot">
          <div className="font-pixel font-semibold">A plot against the King</div>
          <p className="italic text-stone-700">
            {dukeOf(g.plot.duke).duke} plans to seize the throne and wants your army. Decide in {secs(g.plot.until - state.tick)}s.
          </p>
          <div className="mt-1 grid grid-cols-3 gap-1">
            {choice("warn", "Warn the King", "bg-emerald-700", "Usually he believes you, and rewards you")}
            {choice("join", "Join the plot", "bg-red-800", "A new King who owes you, if it works. If it fails, the headsman")}
            {choice("stay", "Stay out", "bg-stone-600", "The plot may work, or fail, without you")}
          </div>
        </div>
      )}
      {g.accused && (
        <div className="mt-1.5 border-l-4 border-red-800 bg-red-50 px-2 py-1 text-[11px]" data-testid="general-accused">
          <div className="font-pixel font-semibold">Accused of plotting</div>
          <p className="italic text-stone-700">
            {dukeOf(g.accused.duke).duke} tells the King you plot against him. Answer in {secs(g.accused.until - state.tick)}s, or he may believe it.
          </p>
          <div className="mt-1 grid grid-cols-2 gap-1">
            {choice("answer", `Answer the charges (${answerCost(state)} ${coinName(state)})`, "bg-emerald-700", plotChoiceError(state, "answer") ?? undefined)}
            {choice("ignore", "Let them stand", "bg-stone-600")}
          </div>
        </div>
      )}
      {(sieges.length > 0 || restless.length > 0) && (
        <button type="button" onClick={openWar} className="mt-1.5 w-full border-l-4 border-red-700 bg-red-50 px-2 py-1 text-left text-[11px]" data-testid="general-trouble">
          {sieges.map((id) => (
            <span key={id} className="block font-semibold text-red-900">
              {capitalise(kingdomName(state, state.kingdoms![id].siege!.by))} besieges {kingdomName(state, id)}: falls in {secs(state.kingdoms![id].siege!.until - state.tick)}s.
            </span>
          ))}
          {restless.map((id) => (
            <span key={id} className="block text-red-800">
              {capitalise(kingdomName(state, id))} is close to revolt ({Math.round(state.kingdoms![id].unrest ?? 0)}%).
            </span>
          ))}
          <span className="block text-[10px] underline">Open the war council</span>
        </button>
      )}
    </>
  );
}
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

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
              King {g.king}&apos;s favour: {Math.round(g.favour)}/100. He pays {kingsPay(g.favour, state)} {coins} every {Math.round((GENERAL.payday * 1.5) / 60)} minutes or so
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
                {!k.conquered && (g.rival === id || k.rebel || overlordOf(state, id)) && (
                  <p className="mb-1 flex flex-wrap gap-1 text-[10px]" data-testid={`late-${id}`}>
                    {g.rival === id && <span className="bg-purple-900 px-1 text-white">Rival empire{k.might ? ` (+${Math.round(k.might * 100)}% army)` : ""}</span>}
                    {k.rebel && <span className="bg-red-900 px-1 text-white">Rebels</span>}
                    {overlordOf(state, id) && <span className="bg-stone-700 px-1 text-white">Bows to {kingdomName(state, overlordOf(state, id)!).replace(/^the /, "")}</span>}
                  </p>
                )}
                {!k.conquered && (
                  <p className="mb-1 text-[11px] text-stone-700">
                    Army: about {kingdomArmy(state, id)}. Fleet: {kingdomFleet(state, id)} warships (ours: {warshipsOf(state)}).
                  </p>
                )}
                {!k.conquered && pactOf(state, id) && (
                  <p className="mb-1 text-[11px] font-semibold text-red-900" data-testid={`pact-${id}`}>
                    Allied with {kingdomName(state, pactOf(state, id)!).replace(/^the /, "")}: war with one is war with both.
                  </p>
                )}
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
                {k.conquered && g.lateAt !== undefined && <HeldLand state={state} dispatch={dispatch} id={id} />}
                {!k.conquered && !atWar && g.lateAt !== undefined && (
                  <div className="mt-1 grid grid-cols-2 gap-1">
                    <button type="button" disabled={!!giftError(state, id)} onClick={() => dispatch({ type: "gift", kingdom: id })} className="pixel-btn bg-amber-700 px-1.5 py-1 text-[11px] text-white disabled:opacity-45" title={giftError(state, id) ?? "They like us better"} data-testid={`gift-${id}`}>
                      Send gifts ({giftCost(state, id).currency ?? 0})
                    </button>
                    <button type="button" disabled={!!treatyError(state, id)} onClick={() => dispatch({ type: "treaty", kingdom: id })} className="pixel-btn bg-emerald-700 px-1.5 py-1 text-[11px] text-white disabled:opacity-45" title={treatyError(state, id) ?? "Peace and trade"} data-testid={`treaty-${id}`}>
                      {k.treaty ? "Treaty signed" : "Sign a treaty"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[10px] text-stone-500">
          A raid weakens their army and brings back loot; a conquest takes their island, but many fall at their walls. At war, their armies land on our shore too.
        </p>
        {!g.crowned && <ConspiracySection state={state} dispatch={dispatch} close={() => setPanel(null)} />}
      </div>
    </div>
  );
}

// One of our lands (late game): how restless it is, the soldiers posted
// there, paying to calm it, and a siege to break.
function HeldLand({ state, dispatch, id }: { state: Game["state"]; dispatch: Game["dispatch"]; id: KingdomId }) {
  const k = state.kingdoms![id];
  const unrest = Math.round(k.unrest ?? 0);
  const rate = unrestRate(state, id);
  const siege = k.siege;
  const relieve = siege ? relieveError(state, id) : null;
  return (
    <div className="mt-1 text-[11px]" data-testid={`held-${id}`}>
      <div className="flex items-center gap-1.5">
        <span className="w-14 shrink-0">Unrest</span>
        <div className="h-2 flex-1 border border-[#140e0a] bg-white">
          <div className={cn("h-full", unrest >= 70 ? "bg-red-700" : unrest >= 40 ? "bg-amber-600" : "bg-emerald-600")} style={{ width: `${unrest}%` }} />
        </div>
        <span className="font-num w-16 text-right" title="At 100 they rise in rebellion">
          {unrest}% {rate > 0.005 ? "▲" : rate < -0.005 ? "▼" : ""}
        </span>
      </div>
      <div className="mt-1 flex items-center gap-1">
        <span className="flex-1">Soldiers posted: {k.garrison ?? 0}</span>
        <button type="button" disabled={!!garrisonError(state, id, -1)} onClick={() => dispatch({ type: "garrison", kingdom: id, change: -1 })} className="pixel-btn bg-stone-600 px-1.5 text-white disabled:opacity-45" title={garrisonError(state, id, -1) ?? "Bring 5 home"} data-testid={`garrison-less-${id}`}>
          -5
        </button>
        <button type="button" disabled={!!garrisonError(state, id, 1)} onClick={() => dispatch({ type: "garrison", kingdom: id, change: 1 })} className="pixel-btn bg-[#5b6f8a] px-1.5 text-white disabled:opacity-45" title={garrisonError(state, id, 1) ?? "Post 5 there: they keep the peace, and hold the walls in a siege"} data-testid={`garrison-more-${id}`}>
          +5
        </button>
        <button type="button" disabled={!!calmError(state, id)} onClick={() => dispatch({ type: "calmLand", kingdom: id })} className="pixel-btn bg-amber-700 px-1.5 text-white disabled:opacity-45" title={calmError(state, id) ?? "Pay their lords and feed their poor"} data-testid={`calm-${id}`}>
          Calm ({calmCost(state)})
        </button>
      </div>
      {siege && (
        <button
          type="button"
          disabled={!!relieve}
          onClick={() => dispatch({ type: "relieveSiege", kingdom: id })}
          className="pixel-btn mt-1 flex w-full justify-between bg-red-800 px-2 py-1 text-left text-white disabled:opacity-45"
          data-testid={`relieve-${id}`}
        >
          <span>Break the siege ({siege.force} besiegers)</span>
          <span className="text-[11px]">{relieve ?? `all ${state.soldiers} · ${looks(Math.round(relieveOdds(state, id) * 100))}`}</span>
        </button>
      )}
    </div>
  );
}

// Our own coup: win over the powerful in secret, sway the troops, and strike
// when enough stand behind us. Every whisper raises suspicion.
function ConspiracySection({ state, dispatch, close }: { state: Game["state"]; dispatch: Game["dispatch"]; close: () => void }) {
  const [open, setOpen] = useState(false);
  const c = conspiracyOf(state);
  const coins = coinName(state);
  const strike = coupError(state);
  const sway = swayError(state);
  const bar = (value: number, tone: string, label: string, testId: string, title: string) => (
    <div className="flex items-center gap-1.5 text-[11px]" title={title} data-testid={testId}>
      <span className="w-16 shrink-0">{label}</span>
      <div className="h-2 flex-1 border border-[#140e0a] bg-white">
        <div className={cn("h-full", tone)} style={{ width: `${Math.round(value)}%` }} />
      </div>
      <span className="font-num w-9 text-right">{Math.round(value)}%</span>
    </div>
  );
  return (
    <div className="mt-3 border-2 border-dashed border-purple-900 bg-purple-50/70 p-2" data-testid="conspiracy">
      <button type="button" onClick={() => setOpen(!open)} className="font-pixel flex w-full items-center justify-between font-semibold" data-testid="conspiracy-toggle">
        <span className="flex items-center gap-1.5">
          <PixelIcon name="crown" size={16} />
          Seize the throne yourself
        </span>
        <span className="text-[11px] underline">{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <div className="mt-2 flex flex-col gap-1.5">
          <p className="text-[11px] text-stone-700">
            Win over the powerful in secret and sway the troops. At {COUP.ready}% support you can strike. Every whisper raises suspicion: if the King&apos;s spies find you out, it is the cells, or the headsman if he is sure.
          </p>
          {bar(c.support, "bg-purple-700", "Support", "coup-support", `Strike at ${COUP.ready}%`)}
          {bar(c.suspicion, c.suspicion >= COUP.sure ? "bg-red-700" : c.suspicion >= COUP.warn ? "bg-amber-600" : "bg-stone-500", "Suspicion", "coup-suspicion", "Fades with time, faster when the King is pleased with you")}
          <div className="grid gap-1 sm:grid-cols-2">
            {COUP.allies.map((a) => {
              const err = conspireError(state, a.id);
              const won = c.allies.includes(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  disabled={!!err}
                  onClick={() => dispatch({ type: "conspire", id: a.id })}
                  className={cn("pixel-btn flex flex-col px-2 py-1 text-left text-[11px] disabled:opacity-60", won ? "bg-emerald-100" : "bg-white")}
                  data-testid={`conspire-${a.id}`}
                >
                  <span className="flex justify-between gap-2 font-semibold">
                    <span>{a.name}</span>
                    <span className="font-num shrink-0">{won ? "with us" : `${allyCost(state, a.id)} ${coins}`}</span>
                  </span>
                  <span className="text-[10px] text-stone-600">{a.detail}. +{a.support}% support.</span>
                  {err && !won && <span className="text-[10px] text-red-800">{err}</span>}
                </button>
              );
            })}
          </div>
          <button type="button" disabled={!!sway} onClick={() => dispatch({ type: "swayTroops" })} className="pixel-btn flex justify-between bg-purple-800 px-2 py-1 text-left text-[11px] text-white disabled:opacity-45" data-testid="coup-sway">
            <span>Sway the troops (+{COUP.sway.support}% support)</span>
            <span>{sway ?? `${swayCost(state)} ${coins}`}</span>
          </button>
          <button
            type="button"
            disabled={!!strike}
            onClick={() => {
              dispatch({ type: "strikeCoup" });
              close();
            }}
            className="pixel-btn font-pixel flex justify-between bg-[#3b0d0d] px-2 py-1.5 text-left text-white disabled:opacity-45"
            data-testid="coup-strike"
          >
            <span>Strike: march on the palace</span>
            <span className="text-[11px]">{strike ?? `${state.soldiers} vs a guard of ${royalGuard(state)} · ${looks(Math.round(coupOdds(state) * 100))}`}</span>
          </button>
          <p className="text-[10px] text-stone-500">If the coup fails, you are executed. If it wins, the throne is yours.</p>
        </div>
      )}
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


