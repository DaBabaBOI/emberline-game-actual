"use client";

// The sea battle before a landing (General mode), played round by round:
// where the fleets are, what their admiral tries, the weather, and what
// happens partway. Commanded (SeaCommand), you see their move each round and
// give your fleet its order; otherwise (their invasions) it plays out as our
// captains fought it, and can be skipped (sea.ts).

import { useEffect, useMemo, useState } from "react";
import { FLEETS, SEA_MOVES, SEA_ORDERS, SEA_WEATHER, type SeaBattle, type SeaOrder, type SeaRound } from "@/game/sea";
import { seaPlayed, type SeaInput } from "@/game/engine";

const W = 640;
const H = 300;
const ROUND_MS = 2800;

type Spot = { x: number; y: number; r?: number };

// Where n ships of a side stand in a round.
function column(n: number, x: number, spread = 1): Spot[] {
  const gap = Math.min(34, 220 / Math.max(1, n)) * spread;
  return Array.from({ length: n }, (_, i) => ({ x: x + (i % 2 ? 14 : 0), y: H / 2 + (i - (n - 1) / 2) * gap }));
}
function arc(n: number, cx: number, cy: number, rad: number, from: number, to: number): Spot[] {
  return Array.from({ length: n }, (_, i) => {
    const a = from + ((to - from) * (i + 0.5)) / Math.max(1, n);
    return { x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad * 0.8, r: a + Math.PI };
  });
}

function placesFor(round: SeaRound | null, start: { ours: number; theirs: number }) {
  const ours = Math.min(12, round ? round.ours : start.ours);
  const theirs = Math.min(12, round ? round.theirs : start.theirs);
  const t = round?.tactic;
  let us = column(ours, 170);
  let them = column(theirs, 470);
  switch (t) {
    case "ram":
      them = column(theirs, 250);
      break;
    case "board":
      them = column(theirs, 205);
      break;
    case "encircle":
      them = arc(theirs, 175, H / 2, 120, -Math.PI * 0.75, Math.PI * 0.75);
      break;
    case "feint":
      us = column(ours, 340, 1.3);
      them = column(theirs, 590);
      break;
    case "trap":
      us = column(ours, 380, 1.6);
      them = arc(theirs, 385, H / 2, 140, -Math.PI * 0.8, Math.PI * 0.8);
      break;
    case "shore":
      them = column(theirs, 545);
      us = column(ours, 330);
      break;
    case "flee":
      if (round?.ourFlee) us = column(ours, -60);
      else them = column(theirs, W + 60);
      break;
    case "chase":
      us = column(ours, 330);
      them = [];
      break;
    case "unopposed":
      us = [];
      them = column(theirs, 230);
      break;
  }
  return { us, them };
}

function Ship({ spot, ours, i, heavy }: { spot: Spot; ours: boolean; i: number; heavy?: boolean }) {
  const face = ours ? 1 : -1;
  return (
    <g style={{ transform: `translate(${spot.x}px, ${spot.y}px)`, transition: "transform 1.3s ease-in-out" }}>
      <g transform={`scale(${face * (heavy ? 1.2 : 1)}, 1)`}>
        <path d="M -14 4 L 14 4 L 9 10 L -10 10 Z" fill={ours ? "#1e3a5f" : "#5f1e1e"} />
        <line x1="0" y1="4" x2="0" y2="-16" stroke="#3b2a1a" strokeWidth="1.5" />
        <path d={`M 1 -15 Q ${9 + (i % 2)} -8 1 0 Z`} fill={ours ? "#93c5fd" : "#fca5a5"} stroke="#1f2937" strokeWidth="0.5" />
      </g>
    </g>
  );
}

// The sea, the fleets where they stand this round, gun smoke, fire ships,
// their coast and fort, and the weather.
function SeaPicture({ battle, round, step, counts }: { battle: Pick<SeaBattle, "kind" | "weather" | "ours" | "theirs">; round: SeaRound | null; step: number; counts?: { ours: number; theirs: number } }) {
  const places = useMemo(() => placesFor(round, counts ?? { ours: battle.ours, theirs: battle.theirs }), [round, battle, counts]);
  const firing = round && !["flee", "chase", "feint"].includes(round.tactic);
  const fort = round?.event === "fortUs" || round?.event === "fortThem" || round?.tactic === "shore";
  return (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full border-2 border-[#140e0a]" role="img" aria-label="The sea battle">
          <defs>
            <linearGradient id="sea-g" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={battle.weather === "storm" ? "#1f3442" : "#2b6a8f"} />
              <stop offset="1" stopColor={battle.weather === "storm" ? "#0f1e28" : "#174560"} />
            </linearGradient>
          </defs>
          <rect width={W} height={H} fill="url(#sea-g)" />
          {Array.from({ length: 14 }, (_, i) => (
            <path key={i} d={`M ${(i * 97) % W} ${(i * 53) % H} q 8 -4 16 0 t 16 0`} stroke="#ffffff" strokeOpacity="0.18" fill="none" className="sea-wave" style={{ animationDelay: `${i * 0.3}s` }} />
          ))}
          {/* Their coast and its fort. */}
          <path d={`M ${W - 40} 0 Q ${W - 60} ${H / 2} ${W - 40} ${H} L ${W} ${H} L ${W} 0 Z`} fill="#6b7a3c" />
          <g transform={`translate(${W - 34}, ${H / 2 - 18})`} opacity={fort ? 1 : 0.55}>
            <rect width="22" height="22" fill="#8b8b83" stroke="#2a2a2a" />
            <rect x="-2" y="-6" width="6" height="6" fill="#8b8b83" stroke="#2a2a2a" />
            <rect x="18" y="-6" width="6" height="6" fill="#8b8b83" stroke="#2a2a2a" />
            {fort && <circle cx="-6" cy="10" r="5" fill="#fde68a" className="sea-flash" />}
          </g>
          {/* Fire ships drifting into our line. */}
          {round?.tactic === "fire" &&
            places.us.slice(0, 3).map((p, i) => (
              <g key={`f${step}-${i}`} style={{ transform: `translate(${p.x + 18}px, ${p.y}px)` }}>
                <circle r="7" fill="#f97316" className="sea-flash" />
                <circle r="4" cy="-4" fill="#fde047" className="sea-flash" />
              </g>
            ))}
          {places.us.map((p, i) => (
            <Ship key={`u${i}`} spot={p} ours i={i} />
          ))}
          {places.them.map((p, i) => (
            <Ship key={`t${i}`} spot={p} ours={false} i={i} heavy={battle.kind === "heavy"} />
          ))}
          {/* Gun smoke this round. */}
          {firing &&
            Array.from({ length: 8 }, (_, i) => {
              const a = places.us[i % Math.max(1, places.us.length)];
              const b = places.them[i % Math.max(1, places.them.length)];
              if (!a && !b) return null;
              const p = i % 2 && a ? a : b ?? a;
              return <circle key={`s${step}-${i}`} cx={p.x + (i % 2 ? 16 : -16)} cy={p.y - 4} r="6" fill="#e5e7eb" className="sea-smoke" style={{ animationDelay: `${(i * 0.17) % 1.2}s` }} />;
            })}
          {battle.weather === "fog" && <rect width={W} height={H} fill="#e5e7eb" opacity="0.45" className="sea-fog" />}
          {battle.weather === "storm" &&
            Array.from({ length: 30 }, (_, i) => <line key={i} x1={(i * 41) % W} y1={(i * 67) % H} x2={((i * 41) % W) - 8} y2={((i * 67) % H) + 18} stroke="#cbd5e1" strokeOpacity="0.45" className="sea-rain" />)}
          {(battle.weather === "windUs" || battle.weather === "windThem") && (
            <g transform={`translate(${W / 2}, 22) scale(${battle.weather === "windUs" ? 1 : -1}, 1)`}>
              <path d="M -40 0 L 30 0 M 20 -8 L 32 0 L 20 8" stroke="#f8fafc" strokeWidth="2.5" fill="none" />
              <text x="-40" y="-6" fontSize="11" fill="#f8fafc" transform={battle.weather === "windThem" ? "scale(-1,1) translate(-10,0)" : undefined}>
                wind
              </text>
            </g>
          )}
          <text x="12" y={H - 10} fontSize="13" fill="#bfdbfe">
            Ours: {counts ? counts.ours : round ? round.ours : battle.ours}
          </text>
          <text x={W - 140} y={H - 10} fontSize="13" fill="#fecaca">
            Theirs: {counts ? counts.theirs : round ? round.theirs : battle.theirs}
          </text>
        </svg>
  );
}

export function SeaBattleScene({ battle, title, onDone, startDone = false }: { battle: SeaBattle; title: string; onDone: () => void; startDone?: boolean }) {
  // (Commanded, it was watched round by round already: straight to the end.)
  const [step, setStep] = useState(startDone ? battle.rounds.length : -1);
  const rounds = battle.rounds;
  const done = step >= rounds.length;
  useEffect(() => {
    if (done) return;
    const t = setTimeout(() => setStep((s) => s + 1), step < 0 ? 2200 : ROUND_MS);
    return () => clearTimeout(t);
  }, [step, done]);
  const round = step >= 0 && step < rounds.length ? rounds[step] : step >= rounds.length ? rounds[rounds.length - 1] : null;
  const weather = SEA_WEATHER[battle.weather];
  const fleet = FLEETS[battle.kind];
  const won = battle.edge > 0.5;
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/80 p-3" data-testid="sea-battle">
      <div className="pixel-panel-dark font-pixel w-full max-w-[700px] p-3 text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="text-base font-semibold md:text-lg">{title}</span>
          <span className="bg-sky-900 px-1.5 text-[11px]">{weather.name}</span>
        </div>
        <p className="mb-1 text-xs text-white/75">
          Their fleet: {fleet.name}. {weather.text}
        </p>
        <SeaPicture battle={battle} round={round} step={step} />
        <p className="mt-2 min-h-[3em] text-sm" data-testid="sea-round">
          {step < 0
            ? `${battle.ours ? `Our ${battle.ours} warships sail out to meet` : "No warships of ours to meet"} ${battle.theirs} ships.`
            : done
              ? won
                ? `We hold the sea: ${battle.sunk} of theirs sank, we lost ${battle.lost}.`
                : `They hold the sea: we lost ${battle.lost}${battle.sunk ? ` and sank ${battle.sunk}` : ""}.`
              : `Round ${step + 1}/${rounds.length}: ${round!.text}`}
          {done && battle.drowned > 0 && ` About ${Math.round(battle.drowned * 100)}% of our landing force drowned.`}
          {done && battle.shell >= 0.03 && ` Our guns weakened their defenders (${Math.round(battle.shell * 100)}%).`}
        </p>
        <div className="mt-1 flex justify-end gap-2">
          {!done && (
            <button type="button" className="pixel-btn bg-[#4a3b2e] px-2 py-1 text-xs" onClick={() => setStep(rounds.length)} data-testid="sea-skip">
              Skip
            </button>
          )}
          {done && (
            <button type="button" className="pixel-btn bg-red-800 px-3 py-1 text-sm text-white" onClick={onDone} data-testid="sea-continue">
              On to the landing
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Commanding our fleet: each round, their move (unless fog hides it) and our
// answer, until one side is beaten, runs, or the rounds are over.
export function SeaCommand({
  play,
  title,
  onOrder,
  onAuto,
}: {
  play: { seed: number; input: SeaInput; orders: SeaOrder[] };
  title: string;
  onOrder: (order: SeaOrder) => void;
  onAuto: () => void;
}) {
  const battle = useMemo(() => seaPlayed(play), [play]);
  const [help, setHelp] = useState(play.orders.length === 0);
  const p = battle.pending;
  const last = battle.rounds.length ? battle.rounds[battle.rounds.length - 1] : null;
  const weather = SEA_WEATHER[battle.weather];
  const fleet = FLEETS[battle.kind];
  if (!p) return null;
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center overflow-y-auto bg-black/80 p-3" data-testid="sea-command">
      <div className="pixel-panel-dark font-pixel my-auto w-full max-w-[720px] p-3 text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="text-base font-semibold md:text-lg">{title}</span>
          <span className="flex items-center gap-1.5 text-[11px]">
            <span className="bg-sky-900 px-1.5">{weather.name}</span>
            <span className="bg-[#4a3b2e] px-1.5">
              Round {p.round + 1} of {p.of}
            </span>
          </span>
        </div>
        <p className="mb-1 text-xs text-white/75">
          Their fleet: {fleet.name}. {weather.text}
        </p>
        {help && (
          <p className="mb-1 border-l-2 border-amber-400 bg-black/30 px-2 py-1 text-[11px] text-amber-100" data-testid="sea-help">
            You command the fleet. Each round, see what their admiral does and give your answer: every move has one. Win the sea and your guns weaken their
            defenders before the landing; lose it and their ships fire on your landing boats, and some of your warriors drown.{" "}
            <button type="button" className="underline" onClick={() => setHelp(false)}>
              Got it
            </button>
          </p>
        )}
        <SeaPicture battle={battle} round={last} step={p.round} counts={{ ours: p.ours, theirs: p.theirs }} />
        {last && (
          <p className="mt-1 text-xs text-white/80" data-testid="sea-last">
            Round {p.round}: {last.text}
          </p>
        )}
        <p className="mt-1 text-sm" data-testid="sea-move">
          {p.news && <span className="text-cyan-200">{p.news} </span>}
          <span className="text-red-300">Their move: </span>
          {p.hidden ? "In the fog you cannot make out what they are doing." : SEA_MOVES[p.tactic]}
          <span className="text-white/60">
            {" "}
            Ships: ours {p.ours}, theirs {p.theirs}.
          </span>
        </p>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-3">
          {(Object.keys(SEA_ORDERS) as SeaOrder[]).map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => onOrder(o)}
              className={`pixel-btn px-2 py-1 text-left text-xs ${o === "retreat" ? "bg-stone-700" : "bg-[#1e3a5f] hover:bg-[#28507f]"}`}
              data-testid={`sea-order-${o}`}
            >
              <span className="block text-sm font-semibold">
                {SEA_ORDERS[o].name}
                {o === "ram" && battle.weather === "calm" ? " (no wind)" : ""}
              </span>
              <span className="block text-[10px] font-normal text-white/75">{SEA_ORDERS[o].hint}</span>
            </button>
          ))}
        </div>
        <div className="mt-2 flex justify-end">
          <button type="button" className="pixel-btn bg-[#4a3b2e] px-2 py-1 text-xs" onClick={onAuto} data-testid="sea-auto">
            Let the captains fight it
          </button>
        </div>
      </div>
    </div>
  );
}
