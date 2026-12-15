"use client";

// Our coup against the King (General mode), played out in three rounds: the
// palace gates, the halls, the throne room. The outcome is already decided
// in the engine; this shows how it went. Skippable.

import { useEffect, useState } from "react";
import { useGame } from "@/components/civ/game-provider";

const W = 640;
const H = 300;
const ROUND_MS = 2600;
const PLACES = ["The palace gates", "The great halls", "The throne room"];

// Little soldiers in ranks: ours on the left, the royal guard on the right.
function Ranks({ n, x, dir, color, testId }: { n: number; x: number; dir: 1 | -1; color: string; testId: string }) {
  const shown = Math.min(24, n);
  return (
    <g data-testid={testId}>
      {Array.from({ length: shown }, (_, i) => {
        const col = Math.floor(i / 6);
        const row = i % 6;
        const cx = x + dir * col * 22;
        const cy = 150 + (row - 2.5) * 22;
        return (
          <g key={i} className="coup-soldier" style={{ animationDelay: `${(i % 5) * 0.12}s` }}>
            <circle cx={cx} cy={cy - 7} r={4} fill="#e8c9a0" stroke="#140e0a" strokeWidth={1} />
            <rect x={cx - 4} y={cy - 3} width={8} height={11} fill={color} stroke="#140e0a" strokeWidth={1} />
            <line x1={cx + dir * 5} y1={cy - 10} x2={cx + dir * 5} y2={cy + 8} stroke="#9aa3ad" strokeWidth={2} />
          </g>
        );
      })}
    </g>
  );
}

function Backdrop({ step }: { step: number }) {
  return (
    <g>
      <rect width={W} height={H} fill={step === 2 ? "#3a1f2b" : step === 1 ? "#4a4038" : "#55606b"} />
      {/* Stone courses. */}
      {Array.from({ length: 8 }, (_, i) => (
        <line key={i} x1={0} x2={W} y1={30 + i * 34} y2={30 + i * 34} stroke="#00000022" strokeWidth={2} />
      ))}
      <rect y={H - 46} width={W} height={46} fill={step === 2 ? "#7a1f2b" : "#3b332c"} />
      {step === 0 && (
        <g>
          <rect x={W / 2 - 46} y={40} width={92} height={H - 86} fill="#2b2118" stroke="#140e0a" strokeWidth={3} />
          <path d={`M ${W / 2 - 46} 80 Q ${W / 2} 20 ${W / 2 + 46} 80`} fill="#2b2118" stroke="#140e0a" strokeWidth={3} />
          {Array.from({ length: 5 }, (_, i) => (
            <line key={i} x1={W / 2 - 36 + i * 18} x2={W / 2 - 36 + i * 18} y1={60} y2={H - 46} stroke="#6b5a45" strokeWidth={3} />
          ))}
        </g>
      )}
      {step === 1 &&
        [120, 260, 380, 520].map((x) => (
          <g key={x}>
            <rect x={x - 12} y={20} width={24} height={H - 66} fill="#6d6257" stroke="#140e0a" strokeWidth={2} />
            <rect x={x - 6} y={60} width={12} height={20} fill="#f0b030" className="coup-torch" />
          </g>
        ))}
      {step === 2 && (
        <g>
          <rect x={W / 2 - 34} y={48} width={68} height={110} fill="#c9a227" stroke="#140e0a" strokeWidth={3} />
          <rect x={W / 2 - 26} y={58} width={52} height={70} fill="#8a1f2b" />
          <rect x={W / 2 - 40} y={150} width={80} height={26} fill="#a8891f" stroke="#140e0a" strokeWidth={3} />
          <path d={`M ${W / 2 - 16} 40 L ${W / 2 - 16} 28 L ${W / 2 - 8} 36 L ${W / 2} 24 L ${W / 2 + 8} 36 L ${W / 2 + 16} 28 L ${W / 2 + 16} 40 Z`} fill="#f5d142" stroke="#140e0a" strokeWidth={2} />
        </g>
      )}
    </g>
  );
}

export function CoupScene() {
  const { state, dispatch } = useGame();
  const coup = state.general?.coup;
  const show = !!coup && !coup.seen;
  const [step, setStep] = useState(0);
  const [over, setOver] = useState(false);
  useEffect(() => {
    if (!show || over) return;
    const id = window.setTimeout(() => (step >= 2 ? setOver(true) : setStep(step + 1)), ROUND_MS);
    return () => window.clearTimeout(id);
  }, [show, step, over]);
  if (!show || !coup) return null;
  const round = coup.rounds[Math.min(step, coup.rounds.length - 1)];
  const done = () => dispatch({ type: "coupSeen" });
  return (
    <div className="pointer-events-auto fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-3" data-testid="coup-scene">
      <div className="pixel-panel w-[min(96vw,700px)] p-3">
        <div className="font-pixel mb-1 flex items-center justify-between text-base font-bold">
          <span>The coup: {PLACES[step]}</span>
          <span className="font-num text-[11px] font-normal">Round {step + 1}/3</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full border-2 border-[#140e0a]" role="img" aria-label={round.text}>
          <Backdrop step={step} />
          <g className="coup-ranks" transform={`translate(${step * 30} 0)`}>
            <Ranks n={round.ours} x={110} dir={-1} color="#5b6f8a" testId="coup-ours" />
          </g>
          <Ranks n={round.theirs} x={W - 110} dir={1} color="#8a1f2b" testId="coup-theirs" />
          {step === 2 && coup.won ? (
            <text x={W / 2} y={H - 18} textAnchor="middle" fontSize={18} fill="#f5d142" fontWeight="bold">
              Long live the new ruler!
            </text>
          ) : null}
        </svg>
        <div className="mt-1 flex justify-between text-[11px]">
          <span>Ours: {round.ours}</span>
          <span>The royal guard: {round.theirs}</span>
        </div>
        <p className="mt-1 min-h-[2.5em] text-sm" data-testid="coup-round">
          {round.text}
        </p>
        <div className="mt-2 flex gap-2">
          {!over && (
            <button type="button" onClick={() => {
                setStep(2);
                setOver(true);
              }} className="pixel-btn flex-1 bg-stone-600 px-2 py-1 text-white" data-testid="coup-skip">
              Skip
            </button>
          )}
          {over && (
            <button type="button" onClick={done} className={`pixel-btn font-pixel flex-1 px-2 py-1 text-white ${coup.won ? "bg-emerald-700" : "bg-red-800"}`} data-testid="coup-continue">
              {coup.won ? "Take the throne" : "Face the headsman"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
